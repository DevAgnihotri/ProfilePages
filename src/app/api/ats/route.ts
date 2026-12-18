import { NextResponse } from "next/server";
import type { StudentData } from "@/data/student-data";
import { callAiText, type AiProvider } from "@/lib/ai";

const STOPWORDS = new Set([
  "a", "about", "above", "after", "again", "against", "all", "am", "an", "and", "any", "are", "as", "at",
  "be", "because", "been", "before", "being", "below", "between", "both", "but", "by", "can", "could",
  "did", "do", "does", "doing", "down", "during", "each", "few", "for", "from", "further", "had", "has",
  "have", "having", "he", "her", "here", "hers", "herself", "him", "himself", "his", "how", "i", "if",
  "in", "into", "is", "it", "its", "itself", "just", "me", "more", "most", "my", "myself", "no", "nor",
  "not", "now", "of", "off", "on", "once", "only", "or", "other", "our", "ours", "ourselves", "out",
  "over", "own", "same", "she", "should", "so", "some", "such", "than", "that", "the", "their", "theirs",
  "them", "themselves", "then", "there", "these", "they", "this", "those", "through", "to", "too", "under",
  "until", "up", "very", "was", "we", "were", "what", "when", "where", "which", "while", "who", "whom",
  "why", "will", "with", "would", "you", "your", "yours", "yourself", "yourselves",
  "role", "job", "work", "working", "team", "teams", "experience", "years", "year", "looking", "seeking",
  "strong", "good", "great", "excellent", "ability", "skills", "skill", "required", "preferred", "plus",
  "including", "using", "used", "use", "build", "building", "help", "support", "ensure", "well", "also",
  "must", "able", "within", "across", "new", "make", "need", "needs", "company", "candidate", "position",
  "responsibilities", "requirements", "qualifications", "benefits", "opportunity", "apply", "join",
]);

function compactResumeText(student: StudentData): string {
  const lines: string[] = [
    `Name: ${student.name || ""}`,
    `Role: ${student.role || ""}`,
    `Summary: ${student.shortIntroduction || ""} ${student.about || ""}`,
    `Skills: ${(student.skills || []).map((g) => `${g.name}: ${(g.items || []).join(", ")}`).join(" | ")}`,
    `Experience: ${(student.experience || [])
      .map((e) => `${e.role} at ${e.organization} (${e.duration}): ${e.description} ${(e.responsibilities || []).join("; ")}`)
      .join(" | ")}`,
    `Projects: ${(student.projects || [])
      .map((p) => `${p.name} [${(p.technologies || []).join(", ")}]: ${p.description}`)
      .join(" | ")}`,
    `Education: ${(student.education || []).map((ed) => `${ed.degree} - ${ed.institution}`).join(" | ")}`,
    `Achievements: ${(student.achievements || []).map((a) => `${a.title} (${a.organization})`).join(" | ")}`,
    `Focus: ${(student.learningInterests || []).join(", ")}`,
  ];

  return lines.join("\n").slice(0, 2600);
}

function detectResumeProblems(student: StudentData, resumeText: string): string[] {
  const problems: string[] = [];
  if (/\[[^\]]+\]/.test(resumeText)) {
    problems.push("unfinished template placeholders (e.g. [Student Name] or [Project Name]) are still present");
  }
  if (!/\d+%|\d+x|\d+\+/.test(resumeText)) {
    problems.push("no measurable metrics or numbers (%, latency, users, scale) in Experience or Projects");
  }
  if ((student.experience || []).every((e) => (e.responsibilities || []).length < 2)) {
    problems.push("Experience bullets are too thin or generic");
  }
  if ((student.shortIntroduction || "").length < 40) {
    problems.push("Profile Summary is too brief to establish role fit");
  }
  return problems;
}

function localFallbackAts(student: StudentData, resumeText: string, jobDescription: string) {
  const lowerResume = resumeText.toLowerCase();
  const tokens = jobDescription
    .toLowerCase()
    .replace(/[^a-z0-9.+#/\-\s]/g, " ")
    .split(/\s+/)
    .map((t) => t.replace(/^[.\-/]+|[.\-/]+$/g, ""))
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t) && !/^\d+$/.test(t));

  const freq = new Map<string, number>();
  for (const token of tokens) {
    freq.set(token, (freq.get(token) || 0) + 1);
  }

  const uniqueKeywords = Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([word]) => word)
    .slice(0, 25);

  const matched: string[] = [];
  const missing: string[] = [];
  for (const kw of uniqueKeywords) {
    if (lowerResume.includes(kw)) matched.push(kw);
    else missing.push(kw);
  }

  const problems = detectResumeProblems(student, resumeText);
  const penalty = problems.length * 6;
  const rawScore = Math.round((matched.length / (uniqueKeywords.length || 1)) * 85 + 12 - penalty);
  const score = Math.max(12, Math.min(96, rawScore));

  const topMissing = missing.slice(0, 8);
  const topMatched = matched.slice(0, 6);

  const problemText =
    problems.length > 0
      ? `Key issues holding your resume back: ${problems.join("; ")}. `
      : "";

  const paragraph1 = `${problemText}${
    topMissing.length > 0
      ? `Additionally, your resume is missing critical keywords from the job description—specifically: ${topMissing.join(", ")}. An ATS will rank this profile lower until these exact terms appear in your Skills and Project descriptions.`
      : `While core keywords are present, your phrasing does not strongly mirror the job description's exact technical requirements.`
  }`;

  const paragraph2 = `To fix this and push your score above 85%, rewrite your Experience and Project descriptions using strong action verbs paired with concrete metrics (e.g., latency reduced, accuracy gained, users served) rather than generic statements. Move your most relevant ${topMatched.length > 0 ? topMatched.slice(0, 3).join(", ") : "Agentic AI and engineering"} work to the top of your Summary and align your Skills tags directly with the missing terms above.`;

  return {
    score,
    matched: topMatched,
    missing: topMissing,
    paragraph1,
    paragraph2,
    source: "local" as const,
  };
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const activationCode = String(body?.activationCode || "").trim().toLowerCase();
    const jobDescription = String(body?.jobDescription || "").trim().slice(0, 2600);
    const student = body?.student as StudentData | undefined;
    const provider = (["auto", "gemini", "groq"].includes(body?.provider)
      ? body.provider
      : "auto") as AiProvider;

    if (activationCode !== "activate") {
      return NextResponse.json({ error: "Invalid activation code." }, { status: 403 });
    }

    if (!jobDescription || !student) {
      return NextResponse.json({ error: "Job description and resume data are required." }, { status: 400 });
    }

    const resumeText = compactResumeText(student);

    const prompt = `You are a strict ATS resume reviewer for Agentic AI & tech roles. Compare this resume against the job description and be direct about what is wrong with the resume. Return ONLY valid JSON with keys:
- "score": integer 0-100
- "matched": array of up to 6 matched skill/keyword strings
- "missing": array of up to 15 missing high-impact keyword strings
- "paragraph1": 1 direct paragraph (2-3 sentences) calling out specifically what is WRONG or weak in the resume (e.g., placeholders, vague claims, missing metrics, missing JD keywords, be as direct as possible be specific).
- "paragraph2": 1 actionable paragraph (2-3 sentences) explaining exact fixes to Summary, Projects, Skills, and Experience to raise the ATS score.

RESUME:
${resumeText}

JOB DESCRIPTION:
${jobDescription}`;

    const aiRes = await callAiText({
      prompt,
      provider,
      maxTokens: 520,
      temperature: 0.2,
      jsonMode: true,
      signal: request.signal,
    });

    if (!aiRes.ok) {
      if (aiRes.aborted) {
        return NextResponse.json({ error: "Stopped by user.", switches: aiRes.switches }, { status: 499 });
      }
      return NextResponse.json({
        ...localFallbackAts(student, resumeText, jobDescription),
        switches: aiRes.switches,
      });
    }

    const parsed = JSON.parse(aiRes.text);
    return NextResponse.json({
      score: Math.max(0, Math.min(100, Math.round(Number(parsed.score) || 0))),
      matched: Array.isArray(parsed.matched) ? parsed.matched.slice(0, 6).map(String) : [],
      missing: Array.isArray(parsed.missing) ? parsed.missing.slice(0, 15).map(String) : [],
      paragraph1: String(parsed.paragraph1 || ""),
      paragraph2: String(parsed.paragraph2 || ""),
      source: aiRes.usedProvider,
      usedModel: aiRes.usedModel,
      switches: aiRes.switches,
    });
  } catch {
    return NextResponse.json({ error: "Failed to analyze ATS score." }, { status: 500 });
  }
}
