import { auth } from "@clerk/nextjs/server";
import { NextRequest } from "next/server";

export async function POST(req: NextRequest) {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const { question, correctAnswer, baseExplanation } = await req.json();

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
        max_tokens: 200,
        messages: [{
          role: "user",
          content: `Quiz: "${question}"\nCorrect answer: "${correctAnswer}"\nBase explanation: ${baseExplanation}\n\nWrite a 2-sentence deeper explanation of WHY this is correct. Be concise and insightful.`,
        }],
      }),
    });
    if (!res.ok) return Response.json({ explanation: baseExplanation });
    const data = await res.json();
    return Response.json({ explanation: data.content?.[0]?.text ?? baseExplanation });
  } catch {
    return Response.json({ explanation: baseExplanation });
  }
}
