import { auth } from "@clerk/nextjs/server";
import { NextRequest } from "next/server";

export async function POST(req: NextRequest) {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const { topic, style, messages } = await req.json();

  const styleMap: Record<string, string> = {
    socratic:  "Use the Socratic method — guide with questions, never give answers directly.",
    explain:   "Explain clearly step-by-step. Check for understanding after each concept.",
    analogy:   "Use real-world analogies for every abstract concept.",
    challenge: "Push the learner hard. Pose harder questions after each explanation.",
  };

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
        max_tokens: 512,
        system: `You are a personal AI mentor on Jenga Hub tutoring a student on "${topic}".
Teaching style: ${styleMap[style] ?? styleMap.explain}
Be encouraging, adaptive, and focused. Keep responses under 150 words.`,
        messages: messages.length > 0
          ? messages.slice(-15)
          : [{ role:"user", content:`Start my session on "${topic}". Greet me warmly and ask one question to gauge my level.` }],
      }),
    });
    if (!res.ok) throw new Error("API error");
    const data = await res.json();
    return Response.json({ reply: data.content?.[0]?.text ?? "Let's dive in! What do you already know about this topic?" });
  } catch {
    return Response.json({ reply: "I'm having trouble connecting. Please try again in a moment." });
  }
}
