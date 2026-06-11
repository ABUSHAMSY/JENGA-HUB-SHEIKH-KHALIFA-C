import { auth } from "@clerk/nextjs/server";
import { NextRequest } from "next/server";

export async function POST(req: NextRequest) {
  const { userId } = await auth();
  if (!userId) return new Response("Unauthorized", { status: 401 });

  const { messages } = await req.json();

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": process.env.ANTHROPIC_API_KEY!,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: "claude-3-5-sonnet-20241022",
      max_tokens: 1024,
      stream: true,
      system: `You are an expert AI tutor on Jenga Hub, an AI education platform.
You specialize in: large language models, AI safety, AI alignment, prompt engineering, and Constitutional AI.
Be clear, concise, encouraging, and accurate. Use analogies and examples.
Keep responses under 200 words unless detail is truly needed.`,
      messages: messages.slice(-20),
    }),
  });

  if (!res.ok) {
    const error = await res.text();
    return new Response(`API error: ${error}`, { status: 500 });
  }

  // Stream Anthropic SSE directly to client
  const stream = new ReadableStream({
    async start(controller) {
      const reader  = res.body!.getReader();
      const decoder = new TextDecoder();
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          const chunk = decoder.decode(value, { stream: true });
          const lines = chunk.split("\n");
          for (const line of lines) {
            if (!line.startsWith("data: ")) continue;
            const data = line.slice(6).trim();
            if (!data || data === "[DONE]") continue;
            try {
              const event = JSON.parse(data);
              // forward only text delta events
              if (event.type === "content_block_delta" && event.delta?.type === "text_delta") {
                controller.enqueue(new TextEncoder().encode(
                  `data: ${JSON.stringify({ delta: { text: event.delta.text } })}\n\n`
                ));
              }
              if (event.type === "message_stop") {
                controller.enqueue(new TextEncoder().encode("data: [DONE]\n\n"));
              }
            } catch { /* skip malformed */ }
          }
        }
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      "Connection": "keep-alive",
    },
  });
}
