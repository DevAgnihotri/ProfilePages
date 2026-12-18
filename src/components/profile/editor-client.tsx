"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowLeft, ArrowUp, Check, Copy, Eye, FileJson, GripVertical, Loader2, Plus, Save, Sparkles, Square, Trash2, Upload, FileText, X } from "lucide-react";
import { sampleStudent, type StudentData, withDefaults } from "@/data/student";
import { slugify } from "@/lib/profiles";
import { createClient } from "@/lib/supabase/client";
import { Container } from "@/components/profile/primitives";
import { saveStudentProfile, deleteStudentProfile, uploadMediaFile } from "@/actions/profile";
import type { AiProvider } from "@/lib/ai";

const AiProviderContext = createContext<AiProvider>("auto");

type Data = StudentData;
const sections = [
  "Basics",
  "Links",
  "Skills",
  "Projects",
  "Education",
  "Experience",
  "Achievements",
  "Learning",
  "Resume",
  "Import JSON",
] as const;

const JSON_EXTRACT_PROMPT = `=== CHARACTER ===
You are an expert technical resume architect and ATS (Applicant Tracking System) optimization specialist with deep expertise in Agentic AI, software engineering, and modern tech portfolios.

=== ROLE ===
Your role is to take the provided resume/CV text or file, extract every relevant detail, and return a strictly valid JSON object matching the schema below. Refine rough descriptions into crisp, ATS-friendly, keyword-rich statements that highlight technical stack, architecture, and measurable impact without inventing fake facts.

=== EXAMPLE (JSON SCHEMA & FIELD GUIDE) ===
Note: All array fields (contactLinks, skills, projects, education, experience, achievements, learningInterests) can contain MULTIPLE entries—include every relevant item from the resume. Do NOT include any images, profile photos, or video links.

{
  "name": "Full Name",
  "role": "Concise Target Title, 4-8 words (e.g. Agentic AI Engineer & Full-Stack Developer)",
  "shortIntroduction": "2-3 sentences (~35-45 words) in 3rd person summarizing specialization, core tech stack, and current focus.",
  "about": "1 cohesive paragraph (3-4 sentences, ~70-90 words) in 3rd person covering academic/technical background, problem-solving focus, key engineering work, and career direction.",
  "contactLinks": [
    { "label": "LinkedIn", "href": "https://linkedin.com/in/username", "kind": "linkedin" },
    { "label": "GitHub", "href": "https://github.com/username", "kind": "github" },
    { "label": "Email", "href": "mailto:email@example.com", "kind": "email" },
    { "label": "Portfolio", "href": "https://portfolio-url.com", "kind": "portfolio" }
  ],
  "skills": [
    { "name": "AI & Agentic Systems", "items": ["LLMs", "RAG", "Multi-Agent Orchestration", "Prompt Engineering"] },
    { "name": "Languages & Frameworks", "items": ["Python", "TypeScript", "React", "Next.js", "FastAPI"] }
  ],
  "projects": [
    {
      "name": "Project Name",
      "category": "Domain Tag (e.g. Agentic AI, Full-Stack, Cloud)",
      "description": "2-3 sentences (~35-45 words) in 3rd person stating the problem, technical architecture, and outcome.",
      "role": "2-4 short role tags separated by middots (e.g. Architecture · Agent Design · Deployment)",
      "technologies": ["Python", "LangGraph", "TypeScript", "PostgreSQL"],
      "features": ["Action-verb feature 1", "Action-verb feature 2", "Action-verb feature 3"],
      "projectLink": "https://github.com/...",
      "liveLink": "https://live-demo-url.com"
    }
  ],
  "education": [
    {
      "degree": "Full Degree or Program Name",
      "institution": "University or Institution Name",
      "years": "2022 - 2026",
      "details": "1 concise sentence (~15-25 words) with GPA, honors, or relevant coursework."
    }
  ],
  "experience": [
    {
      "organization": "Company or Organization Name",
      "role": "Job or Internship Title",
      "duration": "Month Year - Month Year",
      "description": "1-2 sentences (~25-35 words) in 3rd person summarizing scope and core contribution.",
      "responsibilities": [
        "Built or architected [system/feature] using [tech], improving [outcome].",
        "Engineered [pipeline/API] to [measurable or concrete result]."
      ]
    }
  ],
  "achievements": [
    {
      "title": "Award, Hackathon, or Certification Title",
      "organization": "Issuing Organization",
      "year": "2025",
      "description": "1 short sentence (~10-20 words) explaining the achievement."
    }
  ],
  "learningInterests": ["Agentic AI", "Multi-Agent Systems", "AI Evaluation", "Cloud Architecture"]
}

=== ADJUSTMENTS & GUARDRAILS ===
- Write strictly in 3rd person (never use "I", "my", "me", or "we").
- Use active voice with strong engineering action verbs (Built, Architected, Engineered, Automated, Deployed, Optimized). Never use passive voice.
- Avoid em dashes (—) and en dashes; use commas, periods, or colons instead.
- Stay truthful to the source resume: do not fabricate companies, degrees, or metrics that are not present.
- Exclude all image URLs, profile photos, and video links.
- If a field is missing from the resume, use "" for strings or [] for arrays.

=== EXTRA ===
Output ONLY the raw, valid JSON object so it can be saved directly as a .json file and uploaded. Do NOT wrap it in markdown code fences (\`\`\`json) and do NOT include any introduction, explanation, or trailing text.`;

const inputCls =
  "w-full rounded-md border border-border bg-card px-3.5 py-2.5 text-base sm:text-sm text-obsidian placeholder:text-dust focus:border-orange focus:ring-1 focus:ring-orange focus:outline-none transition-colors";

function Field({
  label,
  value,
  onChange,
  area,
  placeholder,
  assist,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  area?: boolean;
  placeholder?: string;
  assist?: { wordLimit: number; role?: string; fieldLabel?: string };
}) {
  const [assisting, setAssisting] = useState(false);
  const [assistNotice, setAssistNotice] = useState("");
  const [localVal, setLocalVal] = useState(value);
  const [focused, setFocused] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const provider = useContext(AiProviderContext);

  useEffect(() => {
    if (!focused) {
      setLocalVal(value);
    }
  }, [value, focused]);

  const handleBreakAssist = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setAssisting(false);
    setAssistNotice("Stopped by user.");
  };

  const handleAssist = async () => {
    if (!value.trim()) {
      setAssistNotice("Type some rough notes in the box first for AI Assist to rewrite.");
      return;
    }
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setAssisting(true);
    setAssistNotice("");
    try {
      const res = await fetch("/api/gemini-assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          text: value,
          field: assist?.fieldLabel || label,
          wordLimit: assist?.wordLimit || 50,
          role: assist?.role || "Agentic AI Engineer",
          provider,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const switchInfo =
          Array.isArray(data?.switches) && data.switches.length > 0
            ? ` (${data.switches.slice(0, 2).join(" → ")})`
            : "";
        setAssistNotice(`${data?.error || "AI Assist failed."}${switchInfo}`);
      } else if (data?.text) {
        onChange(data.text);
        if (Array.isArray(data?.switches) && data.switches.length > 0) {
          setAssistNotice(
            `Limit hit (${data.switches[0]}) → switched to ${
              data.usedProvider === "groq" ? `Groq (${data.usedModel})` : `Gemini (${data.usedModel})`
            }`
          );
        }
      }
    } catch (err: any) {
      if (err?.name === "AbortError") {
        setAssistNotice("Stopped by user.");
      } else {
        setAssistNotice("Network error calling AI Assist.");
      }
    } finally {
      setAssisting(false);
    }
  };

  return (
    <div className="block w-full">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="label-mono block text-xs text-graphite uppercase tracking-wider">
          {label}
        </span>
        {assist && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleAssist}
              disabled={assisting}
              className="inline-flex items-center gap-1 rounded border border-orange/40 bg-orange/10 px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-orange transition-colors hover:bg-orange hover:text-azure disabled:opacity-50 cursor-pointer"
            >
              {assisting ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Sparkles className="h-3 w-3" />
              )}
              {assisting ? "Drafting..." : `Gemini Assist (~${assist.wordLimit}w)`}
            </button>
            {assisting && (
              <button
                type="button"
                onClick={handleBreakAssist}
                className="inline-flex items-center gap-1 rounded bg-red-600 px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-white hover:bg-red-700 cursor-pointer"
              >
                <Square className="h-2.5 w-2.5 fill-current" />
                Break
              </button>
            )}
          </div>
        )}
      </div>
      {area ? (
        <textarea
          rows={4}
          className={inputCls}
          value={focused ? localVal : value}
          placeholder={placeholder}
          onFocus={() => {
            setFocused(true);
            setLocalVal(value);
          }}
          onBlur={() => {
            setFocused(false);
          }}
          onChange={(e) => {
            const next = e.target.value;
            setLocalVal(next);
            onChange(next);
          }}
        />
      ) : (
        <input
          className={inputCls}
          value={focused ? localVal : value}
          placeholder={placeholder}
          onFocus={() => {
            setFocused(true);
            setLocalVal(value);
          }}
          onBlur={() => {
            setFocused(false);
          }}
          onChange={(e) => {
            const next = e.target.value;
            setLocalVal(next);
            onChange(next);
          }}
        />
      )}
      {assistNotice && (
        <p className="mt-1.5 text-[11px] font-medium text-amber-700">{assistNotice}</p>
      )}
    </div>
  );
}

const toList = (v: string, sep = ",") =>
  v.split(sep).map((x) => (sep === "," ? x.trim() : x));

function MultiImageUploader({
  label,
  images,
  onChange,
}: {
  label: string;
  images: string[];
  onChange: (next: string[]) => void;
}) {
  const [uploading, setUploading] = useState(false);

  const handleFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploading(true);
    const uploaded: string[] = [];
    for (const file of files) {
      if (file.size > 2 * 1024 * 1024) {
        alert(`"${file.name}" is ${(file.size / (1024 * 1024)).toFixed(2)} MB. Maximum allowed size is 2 MB.`);
        continue;
      }
      try {
        const fd = new FormData();
        fd.append("file", file);
        fd.append("bucket", "portfolio-assets");
        const res = await uploadMediaFile(fd);
        if (res.success && res.url) {
          uploaded.push(res.url);
        } else {
          alert(`Upload failed (${file.name}): ${res.error}`);
        }
      } catch {
        alert(`Upload failed (${file.name}): File exceeded the 2 MB server limit.`);
      }
    }
    setUploading(false);
    if (uploaded.length > 0) {
      onChange([...images, ...uploaded]);
    }
    e.target.value = "";
  };

  return (
    <div className="md:col-span-2 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="label-mono text-xs text-graphite uppercase tracking-wider">
          {label}
        </span>
        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-border bg-card px-3 py-1.5 text-xs font-display uppercase tracking-wider text-obsidian hover:border-orange hover:text-orange transition-colors">
          {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
          <span>{uploading ? "Uploading..." : "Upload Images"}</span>
          <input
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            disabled={uploading}
            onChange={handleFiles}
          />
        </label>
      </div>
      {images.length > 0 && (
        <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5">
          {images.map((src, idx) => (
            <div key={idx} className="group relative overflow-hidden rounded-md border border-border bg-obsidian/5">
              <img src={src} alt={`Media ${idx + 1}`} className="aspect-[4/3] w-full object-cover" />
              <button
                type="button"
                aria-label="Remove image"
                onClick={() => onChange(images.filter((_, j) => j !== idx))}
                className="absolute right-1 top-1 rounded bg-obsidian/80 p-1 text-snow opacity-0 transition-opacity group-hover:opacity-100 hover:bg-red-600 cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ListEditor<T>({
  items,
  onChange,
  blank,
  render,
  label,
}: {
  items: T[];
  onChange: (v: T[]) => void;
  blank: T;
  label: string;
  render: (item: T, set: (patch: Partial<T>) => void) => ReactNode;
}) {
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);

  const moveItem = (from: number, to: number) => {
    if (from === to || to < 0 || to >= items.length) return;
    const next = [...items];
    const [moved] = next.splice(from, 1);
    if (moved !== undefined) {
      next.splice(to, 0, moved);
      onChange(next);
    }
  };

  return (
    <div className="space-y-4">
      {items.map((it, i) => (
        <div
          key={i}
          draggable
          onDragStart={() => setDragIndex(i)}
          onDragOver={(e) => {
            e.preventDefault();
            if (overIndex !== i) setOverIndex(i);
          }}
          onDrop={(e) => {
            e.preventDefault();
            if (dragIndex !== null) moveItem(dragIndex, i);
            setDragIndex(null);
            setOverIndex(null);
          }}
          onDragEnd={() => {
            setDragIndex(null);
            setOverIndex(null);
          }}
          className={`relative rounded-lg border bg-snow/80 p-4 sm:p-5 transition-all ${
            overIndex === i && dragIndex !== i
              ? "border-orange ring-2 ring-orange/30"
              : "border-border"
          } ${dragIndex === i ? "opacity-60" : ""}`}
        >
          <div className="mb-4 flex items-center justify-between border-b border-border/60 pb-3">
            <div className="flex items-center gap-2 cursor-grab active:cursor-grabbing">
              <GripVertical className="h-4 w-4 text-dust hover:text-orange" />
              <span className="label-mono font-medium text-orange text-xs tracking-wider uppercase">
                {label} {String(i + 1).padStart(2, "0")}
              </span>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Move up"
                disabled={i === 0}
                onClick={() => moveItem(i, i - 1)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-graphite hover:bg-obsidian/5 hover:text-obsidian disabled:opacity-30 transition-colors cursor-pointer"
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label="Move down"
                disabled={i === items.length - 1}
                onClick={() => moveItem(i, i + 1)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-graphite hover:bg-obsidian/5 hover:text-obsidian disabled:opacity-30 transition-colors cursor-pointer"
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label="Remove item"
                onClick={() => onChange(items.filter((_, j) => j !== i))}
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-graphite hover:bg-destructive/10 hover:text-destructive transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
          <div className="grid gap-4 grid-cols-1 md:grid-cols-2">
            {render(it, (patch) =>
              onChange(items.map((x, j) => (j === i ? { ...x, ...patch } : x)))
            )}
          </div>
        </div>
      ))}
      <button
        type="button"
        onClick={() => onChange([...items, structuredClone(blank)])}
        className="inline-flex items-center gap-1.5 rounded-md border border-dashed border-border px-4 py-2.5 font-display text-xs uppercase tracking-[0.08em] text-obsidian hover:border-orange hover:text-orange transition-colors cursor-pointer"
      >
        <Plus className="h-3.5 w-3.5" /> Add {label.toLowerCase()}
      </button>
    </div>
  );
}

export default function ProfileEditorClient({
  profileId,
  initialSlug,
  initialData,
  isNew,
}: {
  profileId: string;
  initialSlug: string;
  initialData: Data;
  isNew?: boolean;
}) {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [tab, setTab] = useState<(typeof sections)[number]>("Basics");
  const [slug, setSlug] = useState(initialSlug);
  const [d, setData] = useState<Data>(initialData);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [currentId, setCurrentId] = useState(profileId);
  const [aiProvider, setAiProvider] = useState<AiProvider>("auto");
  const tabListRef = useRef<HTMLUListElement>(null);

  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadingResume, setUploadingResume] = useState(false);
  const [promptCopied, setPromptCopied] = useState(false);
  const [jsonPaste, setJsonPaste] = useState("");
  const [jsonStatus, setJsonStatus] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  const applyImportedJson = (rawText: string) => {
    try {
      const cleaned = rawText
        .trim()
        .replace(/^```json\s*/i, "")
        .replace(/^```\s*/i, "")
        .replace(/```$/i, "")
        .trim();
      const parsed = JSON.parse(cleaned) as Partial<Data>;
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        setJsonStatus({ type: "err", msg: "JSON must be an object matching the schema." });
        return;
      }

      const nextData = withDefaults({
        ...d,
        name: typeof parsed.name === "string" && parsed.name.trim() ? parsed.name.trim() : d.name,
        role: typeof parsed.role === "string" && parsed.role.trim() ? parsed.role.trim() : d.role,
        shortIntroduction:
          typeof parsed.shortIntroduction === "string" ? parsed.shortIntroduction : d.shortIntroduction,
        about: typeof parsed.about === "string" ? parsed.about : d.about,
        contactLinks: Array.isArray(parsed.contactLinks)
          ? parsed.contactLinks.map((l) => ({
              label: String(l?.label || "Link"),
              href: String(l?.href || ""),
              kind: (["linkedin", "github", "email", "portfolio"].includes(String(l?.kind))
                ? l.kind
                : "portfolio") as Data["contactLinks"][number]["kind"],
            }))
          : d.contactLinks,
        skills: Array.isArray(parsed.skills)
          ? parsed.skills.map((s) => ({
              name: String(s?.name || "Skills"),
              items: Array.isArray(s?.items) ? s.items.map(String) : [],
            }))
          : d.skills,
        projects: Array.isArray(parsed.projects)
          ? parsed.projects.map((p, idx) => ({
              name: String(p?.name || ""),
              category: String(p?.category || ""),
              description: String(p?.description || ""),
              role: String(p?.role || ""),
              technologies: Array.isArray(p?.technologies) ? p.technologies.map(String) : [],
              features: Array.isArray(p?.features) ? p.features.map(String) : [],
              image: d.projects[idx]?.image || "",
              shortVideo: d.projects[idx]?.shortVideo || "",
              detailedVideo: d.projects[idx]?.detailedVideo || "",
              liveLink: typeof p?.liveLink === "string" ? p.liveLink : d.projects[idx]?.liveLink || "",
              projectLink: String(p?.projectLink || "#"),
            }))
          : d.projects,
        education: Array.isArray(parsed.education)
          ? parsed.education.map((e) => ({
              degree: String(e?.degree || ""),
              institution: String(e?.institution || ""),
              years: String(e?.years || ""),
              details: String(e?.details || ""),
            }))
          : d.education,
        experience: Array.isArray(parsed.experience)
          ? parsed.experience.map((x) => ({
              organization: String(x?.organization || ""),
              role: String(x?.role || ""),
              duration: String(x?.duration || ""),
              description: String(x?.description || ""),
              responsibilities: Array.isArray(x?.responsibilities)
                ? x.responsibilities.map(String)
                : [],
            }))
          : d.experience,
        achievements: Array.isArray(parsed.achievements)
          ? parsed.achievements.map((a) => ({
              title: String(a?.title || ""),
              organization: String(a?.organization || ""),
              year: String(a?.year || ""),
              description: String(a?.description || ""),
            }))
          : d.achievements,
        learningInterests: Array.isArray(parsed.learningInterests)
          ? parsed.learningInterests.map(String)
          : d.learningInterests,
      });

      setData(nextData);
      setSaved(false);
      if ((slug === "new-student" || slug === "new-staff" || !slug) && nextData.name && !nextData.name.startsWith("[")) {
        setSlug(slugify(nextData.name));
      }
      setJsonStatus({
        type: "ok",
        msg: "Profile data imported from JSON! Review the tabs and click Save to persist.",
      });
    } catch {
      setJsonStatus({
        type: "err",
        msg: "Invalid JSON. Make sure you pasted or uploaded valid JSON without extra text.",
      });
    }
  };

  const handleJsonFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setJsonPaste(text);
    applyImportedJson(text);
    e.target.value = "";
  };

  const handleCopyPrompt = async () => {
    await navigator.clipboard.writeText(JSON_EXTRACT_PROMPT);
    setPromptCopied(true);
    setTimeout(() => setPromptCopied(false), 2000);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      alert(`Photo is ${(file.size / (1024 * 1024)).toFixed(2)} MB. Maximum allowed size is 2 MB.`);
      e.target.value = "";
      return;
    }
    setUploadingPhoto(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("bucket", "portfolio-assets");

      const res = await uploadMediaFile(fd);
      if (!res.success) {
        alert(`Photo upload failed: ${res.error}`);
        return;
      }
      set({ profileImage: res.url });
    } catch {
      alert("Photo upload failed: File exceeded the 2 MB server limit.");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleResumeUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      alert(`Resume is ${(file.size / (1024 * 1024)).toFixed(2)} MB. Maximum allowed size is 2 MB.`);
      e.target.value = "";
      return;
    }
    setUploadingResume(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("bucket", "portfolio-assets");

      const res = await uploadMediaFile(fd);
      if (!res.success) {
        alert(`Resume upload failed: ${res.error}`);
        return;
      }
      if (res.url) {
        set({
          resume: {
            url: res.url,
            downloadUrl: res.url,
          },
        });
      }
    } catch {
      alert("Resume upload failed: File exceeded the 2 MB server limit.");
    } finally {
      setUploadingResume(false);
    }
  };

  const set = (patch: Partial<Data>) => {
    setData((prev) => ({ ...prev, ...patch }));
    setSaved(false);
  };

  const handleTabChange = (s: (typeof sections)[number]) => {
    setTab(s);
    const btn = tabListRef.current?.querySelector(`[data-section="${s}"]`);
    btn?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
  };

  const save = async () => {
    setSaving(true);
    setSaved(false);
    const cleanedSlug = slugify(slug || d.name || "profile");

    const result = await saveStudentProfile({
      id: currentId,
      slug: cleanedSlug,
      data: d,
    });

    setSaving(false);
    if (!result.success) {
      alert(`Failed to save: ${result.error}`);
      return;
    }

    setSaved(true);
    if (isNew && currentId === "new" && result.id) {
      setCurrentId(result.id);
      router.replace(`/dashboard/${result.id}`);
    } else {
      setTimeout(() => setSaved(false), 3000);
    }
  };

  const remove = async () => {
    if (!confirm("Are you sure you want to permanently delete this profile?")) return;
    const result = await deleteStudentProfile(currentId);
    if (!result.success) {
      alert(`Delete failed: ${result.error}`);
      return;
    }
    router.push("/");
  };

  return (
    <div className="min-h-screen bg-snow text-foreground">
      {/* Sticky Header */}
      <header className="sticky top-0 z-30 border-b border-border bg-snow/90 backdrop-blur-md">
        <Container className="flex h-16 items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex h-9 w-9 items-center justify-center rounded-md text-graphite hover:bg-obsidian/5 hover:text-obsidian transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <p className="font-display font-medium text-sm text-obsidian truncate max-w-[140px] sm:max-w-[220px]">
                {d.name || "Untitled Profile"}
              </p>
              <p className="label-mono text-[10px] text-dust">
                {saved ? "Saved to cloud" : "Unsaved changes"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {slug && (
              <Link
                href={`/p/${slug}`}
                target="_blank"
                className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-3 py-2 font-display text-xs uppercase tracking-[0.08em] text-obsidian hover:border-orange hover:text-orange transition-colors"
              >
                <Eye className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Preview</span>
              </Link>
            )}
            <button
              onClick={save}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-md bg-orange px-3.5 py-2 font-display text-xs uppercase tracking-[0.08em] text-azure hover:bg-obsidian hover:text-snow disabled:opacity-50 transition-colors shadow-xs"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : saved ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              <span>{saving ? "Saving…" : saved ? "Saved" : "Save"}</span>
            </button>
          </div>
        </Container>
      </header>

      <main className="py-8">
        <Container>
          <div className="grid gap-6 lg:grid-cols-[240px_1fr] lg:gap-8 pb-20 lg:pb-0">
            {/* Navigation Tabs */}
            <nav aria-label="Sections" className="lg:sticky lg:top-24 lg:self-start">
              <div className="rounded-xl border border-border bg-card p-2 sm:p-2.5 shadow-xs">
                <ul
                  ref={tabListRef}
                  className="flex gap-1.5 overflow-x-auto no-scrollbar scroll-smooth lg:flex-col"
                >
                  {sections.map((s, i) => (
                    <li key={s} className="shrink-0 lg:w-full">
                      <button
                        data-section={s}
                        onClick={() => handleTabChange(s)}
                        className={`flex items-center gap-2.5 whitespace-nowrap rounded-lg px-3 py-2 text-left font-display text-xs sm:text-sm font-medium transition-all w-full ${
                          tab === s
                            ? "bg-obsidian text-snow shadow-xs"
                            : "text-graphite hover:bg-snow hover:text-obsidian"
                        }`}
                      >
                        <span
                          className={`label-mono text-xs ${
                            tab === s ? "text-orange" : "text-dust"
                          }`}
                        >
                          {String(i + 1).padStart(2, "0")}
                        </span>
                        <span>{s}</span>
                      </button>
                    </li>
                  ))}
                </ul>

                {currentId !== "new" && (
                  <div className="hidden border-t border-border mt-4 pt-3 lg:block">
                    <button
                      onClick={remove}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-display text-graphite hover:bg-destructive/10 hover:text-destructive transition-colors"
                    >
                      <Trash2 className="h-4 w-4" /> Delete profile
                    </button>
                  </div>
                )}
              </div>
            </nav>

            {/* Editor Form Section */}
            <AiProviderContext.Provider value={aiProvider}>
            <section className="rounded-xl border border-border bg-card p-5 sm:p-7 md:p-9 shadow-xs">
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-border/80 pb-4">
                <div>
                  <p className="label-mono text-xs text-orange uppercase tracking-wider">
                    Editing Section
                  </p>
                  <h2 className="font-display text-2xl sm:text-3xl font-medium text-obsidian mt-0.5">
                    {tab}
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="inline-flex items-center rounded-md border border-border bg-snow p-0.5 text-[11px] font-mono">
                    {(
                      [
                        { id: "auto", label: "Auto (Balanced)" },
                        { id: "gemini", label: "Gemini 3.5 Flash" },
                        { id: "groq", label: "Groq" },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setAiProvider(m.id)}
                        className={`rounded px-2.5 py-1 transition-colors cursor-pointer ${
                          aiProvider === m.id
                            ? "bg-obsidian text-snow font-medium"
                            : "text-graphite hover:text-obsidian"
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                  <span className="label-mono text-xs text-dust rounded bg-snow px-2.5 py-1 border border-border">
                    {sections.indexOf(tab) + 1} of {sections.length}
                  </span>
                </div>
              </div>

              {tab === "Basics" && (
                <div className="grid gap-4 sm:gap-5 grid-cols-1 md:grid-cols-2">
                  <div className="md:col-span-2">
                    <span className="label-mono mb-1.5 block text-xs text-graphite uppercase tracking-wider">
                      Profile type
                    </span>
                    <div className="inline-flex rounded-md border border-border bg-snow p-1">
                      {(["student", "staff"] as const).map((type) => {
                        const active = (d.profileType || "student") === type;
                        return (
                          <button
                            key={type}
                            type="button"
                            onClick={() => set({ profileType: type })}
                            className={`rounded px-4 py-1.5 font-display text-xs uppercase tracking-wider transition-colors cursor-pointer ${
                              active
                                ? "bg-obsidian text-snow"
                                : "text-graphite hover:text-obsidian"
                            }`}
                          >
                            {type === "student" ? "Student (Listed on Directory)" : "Staff (Unlisted / Direct URL)"}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <Field label="Full name" value={d.name} onChange={(v) => set({ name: v })} />
                  <Field
                    label="Web address (slug)"
                    value={slug}
                    onChange={setSlug}
                    placeholder="jane-doe"
                  />
                  <Field
                    label="Role / title"
                    value={d.role}
                    onChange={(v) => set({ role: v })}
                    assist={{ wordLimit: 10, role: d.role }}
                  />
                  <Field
                    label="Photo Caption Label (Below Image)"
                    value={d.imageCaptionLabel || ""}
                    onChange={(v) => set({ imageCaptionLabel: v })}
                    placeholder={d.profileType === "staff" ? "e.g. Faculty, Lead Researcher" : "e.g. Student, AI Engineer"}
                  />
                  {d.profileType === "staff" && (
                    <Field
                      label="Footer Label (Staff Only)"
                      value={d.footerText || ""}
                      onChange={(v) => set({ footerText: v })}
                      placeholder="e.g. Department of AI · Faculty Profile"
                    />
                  )}
                  <div className="space-y-2">
                    <span className="label-mono mb-1.5 block text-xs text-graphite uppercase tracking-wider">
                      Profile photo
                    </span>
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-obsidian px-4 py-2.5 text-xs font-display uppercase tracking-wider text-snow hover:bg-orange hover:text-azure transition-colors">
                        {uploadingPhoto ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Upload className="h-4 w-4" />
                        )}
                        <span>{uploadingPhoto ? "Uploading..." : "Upload photo"}</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          disabled={uploadingPhoto}
                          onChange={handlePhotoUpload}
                        />
                      </label>
                      {d.profileImage && (
                        <div className="flex items-center gap-2 rounded-md border border-border bg-card px-2.5 py-1.5">
                          <img
                            src={d.profileImage}
                            alt="Profile preview"
                            className="h-8 w-8 rounded-full object-cover border border-border"
                          />
                          <span className="text-xs text-graphite">Photo uploaded</span>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="md:col-span-2">
                    <Field
                      area
                      label="Short introduction"
                      value={d.shortIntroduction}
                      onChange={(v) => set({ shortIntroduction: v })}
                      assist={{ wordLimit: 35, role: d.role }}
                    />
                  </div>
                  <div className="md:col-span-2">
                    <Field
                      area
                      label="About"
                      value={d.about}
                      onChange={(v) => set({ about: v })}
                      assist={{ wordLimit: 85, role: d.role }}
                    />
                  </div>
                </div>
              )}

              {tab === "Links" && (
                <ListEditor
                  label="Link"
                  items={d.contactLinks}
                  onChange={(v) => set({ contactLinks: v })}
                  blank={{ label: "LinkedIn", href: "", kind: "linkedin" as const }}
                  render={(l, s) => (
                    <>
                      <Field label="Label" value={l.label} onChange={(v) => s({ label: v })} />
                      <Field
                        label="URL"
                        value={l.href}
                        onChange={(v) => s({ href: v })}
                        placeholder="https:// or mailto:"
                      />
                      <label className="block md:col-span-2">
                        <span className="label-mono mb-1.5 block text-xs text-graphite uppercase tracking-wider">
                          Icon
                        </span>
                        <select
                          className={inputCls}
                          value={l.kind}
                          onChange={(e) => s({ kind: e.target.value as typeof l.kind })}
                        >
                          <option value="linkedin">LinkedIn</option>
                          <option value="github">GitHub</option>
                          <option value="email">Email</option>
                          <option value="portfolio">Website</option>
                        </select>
                      </label>
                    </>
                  )}
                />
              )}

              {tab === "Skills" && (
                <ListEditor
                  label="Category"
                  items={d.skills}
                  onChange={(v) => set({ skills: v })}
                  blank={{ name: "", items: [] }}
                  render={(c, s) => (
                    <>
                      <Field
                        label="Category name"
                        value={c.name}
                        onChange={(v) => s({ name: v })}
                        placeholder="e.g. Frontend, Tools, Backend"
                      />
                      <Field
                        label="Skills (comma separated)"
                        value={c.items.join(", ")}
                        onChange={(v) => s({ items: toList(v) })}
                        placeholder="React, TypeScript, CSS"
                        assist={{ wordLimit: 20, role: d.role, fieldLabel: "Comma-separated technical skills list" }}
                      />
                    </>
                  )}
                />
              )}

              {tab === "Projects" && (
                <ListEditor
                  label="Project"
                  items={d.projects}
                  onChange={(v) => set({ projects: v })}
                  blank={{
                    name: "",
                    category: "",
                    description: "",
                    role: "",
                    technologies: [],
                    features: [],
                    image: "",
                    shortVideo: "",
                    detailedVideo: "",
                    liveLink: "",
                    galleryImages: [],
                    detailedDescription: "",
                    projectLink: "",
                  }}
                  render={(p, s) => (
                    <>
                      <Field label="Project Name" value={p.name} onChange={(v) => s({ name: v })} />
                      <Field label="Category" value={p.category} onChange={(v) => s({ category: v })} />
                      <Field label="Role (Optional)" value={p.role || ""} onChange={(v) => s({ role: v })} />
                      <Field label="Project URL / Link" value={p.projectLink} onChange={(v) => s({ projectLink: v })} />
                      <Field
                        label="Live Demo URL (Optional)"
                        value={p.liveLink || ""}
                        onChange={(v) => s({ liveLink: v })}
                        placeholder="https://your-live-app.com"
                      />
                      <Field
                        label="Demo Video Link (Optional — YouTube / Loom / MP4)"
                        value={p.shortVideo || ""}
                        onChange={(v) => s({ shortVideo: v })}
                        placeholder="https://youtube.com/watch?v=... or .mp4 URL"
                      />
                      <Field
                        label="Detailed Video Link (Optional)"
                        value={p.detailedVideo || ""}
                        onChange={(v) => s({ detailedVideo: v })}
                        placeholder="https://youtube.com/... or walkthrough URL"
                      />
                      <div className="space-y-1.5">
                        <span className="label-mono mb-1.5 block text-xs text-graphite uppercase tracking-wider">
                          Project image
                        </span>
                        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
                          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-border bg-card px-3 py-2 text-xs font-display uppercase tracking-wider text-obsidian hover:border-orange hover:text-orange transition-colors">
                            <Upload className="h-3.5 w-3.5" />
                            <span>Upload Image</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={async (e) => {
                                const file = e.target.files?.[0];
                                if (!file) return;
                                const fd = new FormData();
                                fd.append("file", file);
                                fd.append("bucket", "portfolio-assets");
                                const res = await uploadMediaFile(fd);
                                if (res.success && res.url) {
                                  s({ image: res.url });
                                } else {
                                  alert(`Image upload failed: ${res.error}`);
                                }
                              }}
                            />
                          </label>
                          {p.image && (
                            <div className="relative group overflow-hidden rounded-md border border-border shadow-xs">
                              <img
                                src={p.image}
                                alt="Project preview"
                                className="h-20 w-32 sm:h-24 sm:w-40 rounded-md object-cover transition-transform duration-300 group-hover:scale-105"
                              />
                            </div>
                          )}
                        </div>
                      </div>
                      <Field
                        label="Technologies (comma separated)"
                        value={p.technologies.join(", ")}
                        onChange={(v) => s({ technologies: toList(v) })}
                      />
                      <div className="md:col-span-2">
                        <Field
                          area
                          label="Description"
                          value={p.description}
                          onChange={(v) => s({ description: v })}
                          assist={{ wordLimit: 45, role: d.role, fieldLabel: "Project description" }}
                        />
                      </div>
                      <div className="md:col-span-2">
                        <Field
                          area
                          label="Key Features (comma separated)"
                          value={p.features.join(", ")}
                          onChange={(v) => s({ features: toList(v) })}
                          assist={{ wordLimit: 30, role: d.role, fieldLabel: "Comma-separated project key features" }}
                        />
                      </div>
                      <MultiImageUploader
                        label="Project Gallery Images (Multiple — Dialog Slider Only)"
                        images={p.galleryImages || []}
                        onChange={(imgs) => s({ galleryImages: imgs })}
                      />
                      <div className="md:col-span-2">
                        <Field
                          area
                          label="Detailed Description (Markdown — Shown in Project Details Dialog, Not in Resume)"
                          value={p.detailedDescription || ""}
                          onChange={(v) => s({ detailedDescription: v })}
                          placeholder="## Architecture&#10;- Built multi-agent pipeline...&#10;&#10;**Impact:** Reduced latency by 40%."
                        />
                      </div>
                    </>
                  )}
                />
              )}

              {tab === "Education" && (
                <ListEditor
                  label="Education"
                  items={d.education}
                  onChange={(v) => set({ education: v })}
                  blank={{
                    institution: "",
                    degree: "",
                    years: "",
                    details: "",
                  }}
                  render={(e, s) => (
                    <>
                      <Field
                        label="Institution"
                        value={e.institution}
                        onChange={(v) => s({ institution: v })}
                      />
                      <Field label="Degree" value={e.degree} onChange={(v) => s({ degree: v })} />
                      <Field label="Years" value={e.years} onChange={(v) => s({ years: v })} />
                      <div className="md:col-span-2">
                        <Field
                          label="Details / Coursework"
                          value={e.details}
                          onChange={(v) => s({ details: v })}
                          assist={{ wordLimit: 25, role: d.role, fieldLabel: "Education details and coursework" }}
                        />
                      </div>
                    </>
                  )}
                />
              )}

              {tab === "Experience" && (
                <ListEditor
                  label="Experience"
                  items={d.experience}
                  onChange={(v) => set({ experience: v })}
                  blank={{
                    role: "",
                    organization: "",
                    duration: "",
                    description: "",
                    responsibilities: [],
                    galleryImages: [],
                    detailedDescription: "",
                  }}
                  render={(x, s) => (
                    <>
                      <Field label="Role" value={x.role} onChange={(v) => s({ role: v })} />
                      <Field
                        label="Organization"
                        value={x.organization}
                        onChange={(v) => s({ organization: v })}
                      />
                      <Field label="Duration" value={x.duration} onChange={(v) => s({ duration: v })} />
                      <div className="md:col-span-2">
                        <Field
                          area
                          label="Description"
                          value={x.description}
                          onChange={(v) => s({ description: v })}
                          assist={{ wordLimit: 40, role: d.role, fieldLabel: "Experience role summary" }}
                        />
                      </div>
                      <div className="md:col-span-2">
                        <Field
                          area
                          label="Responsibilities (one per line)"
                          value={x.responsibilities.join("\n")}
                          onChange={(v) => s({ responsibilities: toList(v, "\n") })}
                          assist={{ wordLimit: 55, role: d.role, fieldLabel: "Experience responsibilities (one bullet per line, no bullet symbols)" }}
                        />
                      </div>
                      <MultiImageUploader
                        label="Experience Media / Images (Multiple — Dialog Slider Only)"
                        images={x.galleryImages || []}
                        onChange={(imgs) => s({ galleryImages: imgs })}
                      />
                      <div className="md:col-span-2">
                        <Field
                          area
                          label="Detailed Description (Markdown — Shown in Experience Details Dialog, Not in Resume)"
                          value={x.detailedDescription || ""}
                          onChange={(v) => s({ detailedDescription: v })}
                          placeholder="## Key Contributions&#10;- Led architecture..."
                        />
                      </div>
                    </>
                  )}
                />
              )}

              {tab === "Achievements" && (
                <ListEditor
                  label="Achievement"
                  items={d.achievements}
                  onChange={(v) => set({ achievements: v })}
                  blank={{
                    title: "",
                    organization: "",
                    year: "",
                    description: "",
                  }}
                  render={(a, s) => (
                    <>
                      <Field label="Title" value={a.title} onChange={(v) => s({ title: v })} />
                      <Field label="Organization" value={a.organization} onChange={(v) => s({ organization: v })} />
                      <Field label="Year" value={a.year} onChange={(v) => s({ year: v })} />
                      <div className="md:col-span-2">
                        <Field
                          area
                          label="Description"
                          value={a.description}
                          onChange={(v) => s({ description: v })}
                          assist={{ wordLimit: 30, role: d.role, fieldLabel: "Achievement description" }}
                        />
                      </div>
                    </>
                  )}
                />
              )}

              {tab === "Learning" && (
                <div className="space-y-4">
                  <Field
                    label="Learning Interests (comma separated)"
                    value={d.learningInterests.join(", ")}
                    onChange={(v) => set({ learningInterests: toList(v) })}
                    placeholder="Agentic AI, Cloud Architecture, Multi-Agent Systems"
                    assist={{ wordLimit: 15, role: d.role, fieldLabel: "Comma-separated Agentic AI and tech focus areas" }}
                  />
                </div>
              )}

              {tab === "Resume" && (
                <div className="space-y-5">
                  <div className="rounded-lg border border-border bg-obsidian p-6 text-snow">
                    <p className="label-mono text-xs text-orange uppercase tracking-wider mb-2">
                      Auto-Generated Resume (Blue &amp; Orange)
                    </p>
                    <p className="text-sm text-snow/80 mb-5">
                      A clean, printable blue-and-orange resume is automatically generated from your profile data (Summary, Experience, Projects, Education, Skills, and Achievements).
                    </p>
                    <div className="flex flex-wrap items-center gap-3">
                      {slug ? (
                        <Link
                          href={`/p/${slug}/resume`}
                          target="_blank"
                          className="inline-flex items-center gap-2 rounded-md bg-orange px-5 py-2.5 text-xs font-display font-medium uppercase tracking-wider text-azure hover:bg-snow hover:text-obsidian transition-colors"
                        >
                          <Eye className="h-4 w-4" />
                          Preview &amp; Download Resume
                        </Link>
                      ) : (
                        <span className="text-xs text-dust">
                          Set a slug and save your profile to preview the generated resume.
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="rounded-lg border border-border bg-card p-6">
                    <p className="label-mono text-xs text-orange uppercase tracking-wider mb-2">
                      Main Profile Download Button
                    </p>
                    <p className="text-sm text-graphite mb-4">
                      Choose which resume is used when visitors click the primary download button on your public profile page.
                    </p>
                    <div className="inline-flex flex-wrap rounded-md border border-border bg-snow p-1">
                      {(
                        [
                          { id: "generated", label: "Generated Resume (Blue & Orange)" },
                          { id: "uploaded", label: "Uploaded PDF Document" },
                        ] as const
                      ).map((opt) => {
                        const active = (d.preferredResume || "generated") === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => set({ preferredResume: opt.id })}
                            className={`rounded px-4 py-1.5 font-display text-xs uppercase tracking-wider transition-colors cursor-pointer ${
                              active
                                ? "bg-obsidian text-snow"
                                : "text-graphite hover:text-obsidian"
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="rounded-lg border border-dashed border-border p-6 bg-card">
                    <p className="label-mono text-xs text-orange uppercase tracking-wider mb-2">
                      Optional: Upload Custom Resume Document
                    </p>
                    <p className="text-sm text-graphite mb-5">
                      Optionally upload a custom PDF or Word resume to store in Supabase alongside the auto-generated resume.
                    </p>

                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-obsidian px-5 py-3 text-xs font-display uppercase tracking-wider text-snow hover:bg-orange hover:text-azure transition-colors">
                      {uploadingResume ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Upload className="h-4 w-4" />
                      )}
                      <span>{uploadingResume ? "Uploading file..." : "Upload Resume (PDF / DOC)"}</span>
                      <input
                        type="file"
                        accept=".pdf,.doc,.docx"
                        className="hidden"
                        disabled={uploadingResume}
                        onChange={handleResumeUpload}
                      />
                    </label>

                    {d.resume?.url && d.resume.url !== "#" ? (
                      <div className="mt-5 flex items-center justify-between gap-3 text-xs text-graphite border-t border-border pt-4">
                        <div className="flex items-center gap-2 truncate">
                          <FileText className="h-4 w-4 text-orange shrink-0" />
                          <span className="truncate max-w-[240px] sm:max-w-md font-medium text-obsidian">
                            Resume attached
                          </span>
                        </div>
                        <a
                          href={d.resume.url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-orange hover:underline shrink-0 font-display font-medium uppercase tracking-wider text-[11px]"
                        >
                          View Document ↗
                        </a>
                      </div>
                    ) : (
                      <p className="mt-4 text-xs text-dust italic">No resume uploaded yet.</p>
                    )}
                  </div>
                </div>
              )}
              {tab === "Import JSON" && (
                <div className="space-y-6">
                  {/* Step 1: Copy Prompt for External AI */}
                  <div className="rounded-lg border border-border bg-obsidian p-5 sm:p-6 text-snow">
                    <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                      <div>
                        <p className="label-mono text-xs text-orange uppercase tracking-wider">
                          Step 1 · External AI Prompt (Text Only)
                        </p>
                        <p className="mt-1 text-sm text-snow/80">
                          Copy this prompt and paste it along with your resume text into any external AI (ChatGPT, Claude, Gemini) to generate a ready-to-import JSON file.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleCopyPrompt}
                        className="inline-flex items-center gap-1.5 rounded-md bg-orange px-4 py-2 text-xs font-display font-medium uppercase tracking-wider text-azure hover:bg-snow hover:text-obsidian transition-colors cursor-pointer shrink-0"
                      >
                        {promptCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        {promptCopied ? "Copied Prompt" : "Copy Prompt"}
                      </button>
                    </div>
                    <pre className="max-h-72 overflow-auto rounded-md border border-snow/15 bg-black/40 p-4 font-mono text-xs leading-relaxed text-snow/90 whitespace-pre-wrap">
                      {JSON_EXTRACT_PROMPT}
                    </pre>
                  </div>

                  {/* Step 2: Upload JSON File or Paste JSON */}
                  <div className="rounded-lg border border-dashed border-border bg-card p-6 space-y-5">
                    <div>
                      <p className="label-mono text-xs text-orange uppercase tracking-wider mb-1">
                        Step 2 · Upload or Paste JSON
                      </p>
                      <p className="text-sm text-graphite">
                        Upload the generated <code className="font-mono text-xs bg-snow px-1.5 py-0.5 rounded border border-border">.json</code> file (or paste it below) to auto-fill all profile tabs. Existing photos and video links are preserved.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <label className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-obsidian px-5 py-3 text-xs font-display uppercase tracking-wider text-snow hover:bg-orange hover:text-azure transition-colors">
                        <FileJson className="h-4 w-4" />
                        <span>Upload JSON File</span>
                        <input
                          type="file"
                          accept=".json,application/json"
                          className="hidden"
                          onChange={handleJsonFileUpload}
                        />
                      </label>
                    </div>

                    <div className="space-y-2 border-t border-border pt-4">
                      <span className="label-mono block text-xs text-graphite uppercase tracking-wider">
                        Or Paste JSON Directly
                      </span>
                      <textarea
                        rows={7}
                        value={jsonPaste}
                        onChange={(e) => setJsonPaste(e.target.value)}
                        placeholder='{ "name": "...", "role": "...", ... }'
                        className={`${inputCls} font-mono text-xs`}
                      />
                      <button
                        type="button"
                        onClick={() => applyImportedJson(jsonPaste)}
                        disabled={!jsonPaste.trim()}
                        className="inline-flex items-center gap-2 rounded-md bg-orange px-5 py-2.5 text-xs font-display font-medium uppercase tracking-wider text-azure hover:bg-obsidian hover:text-snow disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        Apply Pasted JSON
                      </button>
                    </div>

                    {jsonStatus && (
                      <div
                        className={`rounded-md border p-3 text-xs font-medium ${
                          jsonStatus.type === "ok"
                            ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                            : "border-red-300 bg-red-50 text-red-700"
                        }`}
                      >
                        {jsonStatus.msg}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </section>
            </AiProviderContext.Provider>
          </div>
        </Container>
      </main>
    </div>
  );
}
