import { NextResponse } from "next/server";
import { callAiText, type AiProvider } from "@/lib/ai";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const text = String(body?.text || "").trim().slice(0, 1800);
    const field = String(body?.field || "Profile section").trim();
    const wordLimit = Math.max(10, Math.min(150, Number(body?.wordLimit) || 50));
    const role = String(body?.role || "Agentic AI Engineer").trim().slice(0, 120);
    const provider = (["auto", "gemini", "groq"].includes(body?.provider)
      ? body.provider
      : "auto") as AiProvider;

    if (!text) {
      return NextResponse.json(
        { error: "Please type some rough notes or text in the box first." },
        { status: 400 }
      );
    }

    const prompt = `Rewrite the user's input for the "${field}" field of an Agentic AI & tech-focused resume/portfolio (target role: ${role}).
Rules:
- Keep it strictly under ${wordLimit} words.
- Make it ATS-friendly with strong action verbs, concrete technical clarity, and Agentic AI / engineering focus where relevant.
- Remove any bracketed placeholders or fluff. Do not invent fake numbers if none are given.
- Return ONLY the rewritten plain text (no quotes, no markdown headings, no preamble).

INPUT:
${text}`;

    const aiRes = await callAiText({
      prompt,
      provider,
      maxTokens: 260,
      temperature: 0.3,
      signal: request.signal,
    });

    if (!aiRes.ok) {
      if (aiRes.aborted) {
        return NextResponse.json({ error: "Stopped by user.", switches: aiRes.switches }, { status: 499 });
      }
      return NextResponse.json(
        {
          error: "All AI models & keys exhausted. Check GEMINI_API_KEY / GROQ_API_KEY in .env.",
          switches: aiRes.switches,
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      text: aiRes.text,
      usedProvider: aiRes.usedProvider,
      usedModel: aiRes.usedModel,
      switches: aiRes.switches,
    });
  } catch {
    return NextResponse.json({ error: "Failed to draft text with AI Assist." }, { status: 500 });
  }
}
