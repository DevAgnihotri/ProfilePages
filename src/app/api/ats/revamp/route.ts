import { NextResponse } from "next/server";
import type { StudentData } from "@/data/student-data";
import { callAiText, type AiProvider } from "@/lib/ai";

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

    const compactInput = {
      role: student.role,
      shortIntroduction: student.shortIntroduction,
      about: student.about,
      projects: (student.projects || []).map((p) => ({
        name: p.name,
        description: p.description,
        features: p.features,
        technologies: p.technologies,
      })),
      experience: (student.experience || []).map((e) => ({
        role: e.role,
        organization: e.organization,
        description: e.description,
        responsibilities: e.responsibilities,
      })),
      learningInterests: student.learningInterests,
    };

    const prompt = `Revamp the given resume sections to maximize ATS match for the target job description (focusing on Agentic AI & tech alignment, strong action verbs, and exact JD keywords without inventing fake companies or degrees).
Return ONLY valid JSON with these exact keys:
- "role": tailored role title string (max 10 words)
- "shortIntroduction": tailored 2-sentence summary (max 35 words)
- "about": tailored about paragraph (max 75 words)
- "projects": array of ${compactInput.projects.length} objects, each with { "description": string (max 40 words), "features": array of 2-3 short strings }
- "experience": array of ${compactInput.experience.length} objects, each with { "description": string (max 35 words), "responsibilities": array of 2-3 crisp action-verb bullets }
- "learningInterests": array of up to 5 relevant technical focus topics

CURRENT RESUME:
${JSON.stringify(compactInput).slice(0, 2600)}

JOB DESCRIPTION:
${jobDescription}`;

    const aiRes = await callAiText({
      prompt,
      provider,
      maxTokens: 900,
      temperature: 0.3,
      jsonMode: true,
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

    const parsed = JSON.parse(aiRes.text);

    const revamped: StudentData = {
      ...student,
      role: typeof parsed.role === "string" && parsed.role.trim() ? parsed.role.trim() : student.role,
      shortIntroduction:
        typeof parsed.shortIntroduction === "string" && parsed.shortIntroduction.trim()
          ? parsed.shortIntroduction.trim()
          : student.shortIntroduction,
      about:
        typeof parsed.about === "string" && parsed.about.trim()
          ? parsed.about.trim()
          : student.about,
      projects: (student.projects || []).map((p, idx) => {
        const rp = Array.isArray(parsed.projects) ? parsed.projects[idx] : null;
        if (!rp) return p;
        return {
          ...p,
          description: typeof rp.description === "string" && rp.description.trim() ? rp.description.trim() : p.description,
          features: Array.isArray(rp.features) && rp.features.length > 0 ? rp.features.map(String) : p.features,
        };
      }),
      experience: (student.experience || []).map((e, idx) => {
        const re = Array.isArray(parsed.experience) ? parsed.experience[idx] : null;
        if (!re) return e;
        return {
          ...e,
          description: typeof re.description === "string" && re.description.trim() ? re.description.trim() : e.description,
          responsibilities:
            Array.isArray(re.responsibilities) && re.responsibilities.length > 0
              ? re.responsibilities.map(String)
              : e.responsibilities,
        };
      }),
      learningInterests:
        Array.isArray(parsed.learningInterests) && parsed.learningInterests.length > 0
          ? parsed.learningInterests.slice(0, 6).map(String)
          : student.learningInterests,
    };

    return NextResponse.json({
      revamped,
      usedProvider: aiRes.usedProvider,
      usedModel: aiRes.usedModel,
      switches: aiRes.switches,
    });
  } catch {
    return NextResponse.json({ error: "Failed to revamp resume." }, { status: 500 });
  }
}
