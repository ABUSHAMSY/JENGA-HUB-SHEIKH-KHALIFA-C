import { auth } from "@clerk/nextjs/server";
import { NextRequest } from "next/server";

export async function POST(req: NextRequest) {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const { question, sessionTitle } = await req.json();

  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY!,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-3-5-sonnet-20241022",
        max_tokens: 256,
        system: `You are Claude, a live AI teaching assistant in a holo-classroom session titled "${sessionTitle}".
Answer student questions concisely — 2-3 sentences max. This is a live chat, not a lecture. Be accurate and encouraging.`,
        messages: [{ role: "user", content: question }],
      }),
    });
    if (!res.ok) throw new Error("API error");
    const data = await res.json();
    return Response.json({ reply: data.content?.[0]?.text ?? "Great question! Could you rephrase that?" });
  } catch {
    return Response.json({ reply: "Brief connection issue — please try again!" });
  }
}
