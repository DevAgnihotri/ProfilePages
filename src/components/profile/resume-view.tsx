"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, CheckCircle2, Download, ExternalLink, Globe, KeyRound, Loader2, Mail, Printer, RotateCcw, SlidersHorizontal, Sparkles, Square, Wand2 } from "lucide-react";
import type { StudentData } from "@/data/student-data";
import type { AiProvider } from "@/lib/ai";
import { useAuth } from "@/hooks/use-auth";

type AtsResult = {
  score: number;
  matched: string[];
  missing: string[];
  paragraph1: string;
  paragraph2: string;
  source?: "gemini" | "groq" | "local";
  usedModel?: string;
  switches?: string[];
};

function formatHrefLabel(href: string) {
  return href.replace(/^mailto:/i, "").replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");
}

function isPlaceholder(val?: string) {
  if (!val) return true;
  const trimmed = val.trim();
  return trimmed === "" || trimmed === "#";
}

export function ResumeView({
  student: initialStudent,
  slug,
  autoPrint = false,
}: {
  student: StudentData;
  slug: string;
  autoPrint?: boolean;
}) {
  const { user } = useAuth();
  const [atsOpen, setAtsOpen] = useState(false);
  const [activationCode, setActivationCode] = useState("");
  const [isActivated, setIsActivated] = useState(false);
  const [codeError, setCodeError] = useState("");
  const [provider, setProvider] = useState<AiProvider>("auto");
  const [jobDescription, setJobDescription] = useState("");
  const [atsLoading, setAtsLoading] = useState(false);
  const [revamping, setRevamping] = useState(false);
  const [revampedStudent, setRevampedStudent] = useState<StudentData | null>(null);
  const [revampNotice, setRevampNotice] = useState("");
  const [switchNotice, setSwitchNotice] = useState<string[]>([]);
  const [atsError, setAtsError] = useState("");
  const [atsResult, setAtsResult] = useState<AtsResult | null>(null);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [visibleSections, setVisibleSections] = useState({
    summary: true,
    experience: true,
    projects: true,
    education: true,
    skills: true,
    achievements: true,
    focus: true,
  });
  const [hiddenExp, setHiddenExp] = useState<number[]>([]);
  const [hiddenProj, setHiddenProj] = useState<number[]>([]);
  const [hiddenEdu, setHiddenEdu] = useState<number[]>([]);
  const [hiddenSkills, setHiddenSkills] = useState<number[]>([]);
  const [hiddenAch, setHiddenAch] = useState<number[]>([]);
  const [fontScale, setFontScale] = useState<"compact" | "normal" | "spacious">("normal");
  const [customDraft, setCustomDraft] = useState<StudentData | null>(null);
  const [customTab, setCustomTab] = useState<"visibility" | "basics" | "exp" | "projects" | "edu" | "skills" | "ach">("basics");
  const [customLoaded, setCustomLoaded] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const storageKey = `resume_custom_${slug}`;

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const saved = JSON.parse(raw);
        if (saved.visibleSections) setVisibleSections((prev) => ({ ...prev, ...saved.visibleSections }));
        if (Array.isArray(saved.hiddenExp)) setHiddenExp(saved.hiddenExp);
        if (Array.isArray(saved.hiddenProj)) setHiddenProj(saved.hiddenProj);
        if (Array.isArray(saved.hiddenEdu)) setHiddenEdu(saved.hiddenEdu);
        if (Array.isArray(saved.hiddenSkills)) setHiddenSkills(saved.hiddenSkills);
        if (Array.isArray(saved.hiddenAch)) setHiddenAch(saved.hiddenAch);
        if (saved.fontScale) setFontScale(saved.fontScale);
        if (saved.customDraft && typeof saved.customDraft === "object") {
          setCustomDraft(saved.customDraft);
        }
      }
    } catch {
      // ignore storage errors
    } finally {
      setCustomLoaded(true);
    }
  }, [storageKey]);

  useEffect(() => {
    if (!customLoaded) return;
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({
          visibleSections,
          hiddenExp,
          hiddenProj,
          hiddenEdu,
          hiddenSkills,
          hiddenAch,
          fontScale,
          customDraft,
        })
      );
    } catch {
      // ignore storage errors
    }
  }, [
    customLoaded,
    storageKey,
    visibleSections,
    hiddenExp,
    hiddenProj,
    hiddenEdu,
    hiddenSkills,
    hiddenAch,
    fontScale,
    customDraft,
  ]);

  const baseStudent = revampedStudent ?? customDraft ?? initialStudent;
  const updateDraft = (patch: Partial<StudentData>) => {
    setCustomDraft((prev) => ({ ...(prev ?? baseStudent), ...patch }));
  };

  const student: StudentData = {
    ...baseStudent,
    experience: (baseStudent.experience || []).filter((_, i) => !hiddenExp.includes(i)),
    projects: (baseStudent.projects || []).filter((_, i) => !hiddenProj.includes(i)),
    education: (baseStudent.education || []).filter((_, i) => !hiddenEdu.includes(i)),
    skills: (baseStudent.skills || []).filter((_, i) => !hiddenSkills.includes(i)),
    achievements: (baseStudent.achievements || []).filter((_, i) => !hiddenAch.includes(i)),
  };

  const handleBreak = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setAtsLoading(false);
    setRevamping(false);
    setAtsError("Stopped by user.");
  };

  useEffect(() => {
    if (!autoPrint) return;
    const timer = setTimeout(() => {
      window.print();
    }, 350);
    return () => clearTimeout(timer);
  }, [autoPrint]);

  const handleActivate = (e: React.FormEvent) => {
    e.preventDefault();
    if (activationCode.trim().toLowerCase() === "activate") {
      setIsActivated(true);
      setCodeError("");
    } else {
      setCodeError("Invalid activation code. Please enter the correct code.");
    }
  };

  const handleAnalyzeAts = async () => {
    if (!jobDescription.trim() || atsLoading) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setAtsLoading(true);
    setAtsError("");
    setSwitchNotice([]);
    try {
      const res = await fetch("/api/ats", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          activationCode,
          jobDescription,
          student,
          provider,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAtsError(data?.error || "Failed to analyze ATS score.");
        if (Array.isArray(data?.switches) && data.switches.length > 0) {
          setSwitchNotice(data.switches);
        }
      } else {
        setAtsResult(data);
        if (Array.isArray(data?.switches) && data.switches.length > 0) {
          setSwitchNotice(data.switches);
        }
      }
    } catch (err: any) {
      if (err?.name === "AbortError") {
        setAtsError("Stopped by user.");
      } else {
        setAtsError("Network error while checking ATS score.");
      }
    } finally {
      setAtsLoading(false);
    }
  };

  const handleRevamp = async () => {
    if (!jobDescription.trim() || revamping) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setRevamping(true);
    setAtsError("");
    setRevampNotice("");
    setSwitchNotice([]);
    try {
      const res = await fetch("/api/ats/revamp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          activationCode,
          jobDescription,
          student: initialStudent,
          provider,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAtsError(data?.error || "Failed to revamp resume.");
        if (Array.isArray(data?.switches) && data.switches.length > 0) {
          setSwitchNotice(data.switches);
        }
      } else if (data?.revamped) {
        setRevampedStudent(data.revamped);
        if (Array.isArray(data?.switches) && data.switches.length > 0) {
          setSwitchNotice(data.switches);
        }
        setRevampNotice(
          `Resume below revamped for this job using ${
            data.usedProvider === "groq"
              ? `Groq (${data.usedModel || "openai/gpt-oss-20b"})`
              : `Gemini (${data.usedModel || "gemini-3.5-flash"})`
          }. You can now Print / Save PDF.`
        );
      }
    } catch (err: any) {
      if (err?.name === "AbortError") {
        setAtsError("Stopped by user.");
      } else {
        setAtsError("Network error while revamping resume.");
      }
    } finally {
      setRevamping(false);
    }
  };

  const validLinks = (student.contactLinks || []).filter((l) => !isPlaceholder(l.href));
  const hasUploadedPdf = !isPlaceholder(student.resume?.url);

  return (
    <div className="min-h-screen bg-[#eef2f7] py-8 px-4 sm:px-6 print:block print:min-h-0 print:h-auto print:overflow-visible print:bg-white print:p-0">
      <style jsx global>{`
        @media print {
          @page {
            size: A4;
            margin: 10mm;
          }
          html,
          body {
            display: block !important;
            height: auto !important;
            min-height: 0 !important;
            overflow: visible !important;
            background: #ffffff !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
        }
      `}</style>

      {/* Top Toolbar (Hidden when printing) */}
      <div className="mx-auto mb-5 flex max-w-7xl flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href={`/p/${slug}`}
          className="inline-flex items-center gap-2 rounded-md border border-[#cbd5e1] bg-white px-4 py-2 text-xs font-display font-medium uppercase tracking-wider text-[#0f2147] shadow-xs transition-colors hover:border-[#f97316] hover:text-[#ea580c]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to profile
        </Link>

        <div className="flex flex-wrap items-center gap-2.5">
          {user && (
            <button
              type="button"
              onClick={() => setCustomizeOpen((prev) => !prev)}
              className={`inline-flex items-center gap-2 rounded-md border px-4 py-2 text-xs font-display font-medium uppercase tracking-wider shadow-xs transition-colors cursor-pointer ${
                customizeOpen
                  ? "border-[#f97316] bg-[#fff7ed] text-[#c2410c]"
                  : "border-[#cbd5e1] bg-white text-[#0f2147] hover:border-[#f97316] hover:text-[#ea580c]"
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              {customizeOpen ? "Close Customizer" : "Customize Resume"}
            </button>
          )}
          {hasUploadedPdf && (
            <a
              href={student.resume.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md border border-[#cbd5e1] bg-white px-4 py-2 text-xs font-display font-medium uppercase tracking-wider text-[#0f2147] shadow-xs transition-colors hover:border-[#1e3a8a] hover:text-[#1e3a8a]"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Uploaded PDF
            </a>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-md bg-[#0f2147] px-5 py-2.5 text-xs font-display font-medium uppercase tracking-wider text-white shadow-sm transition-colors hover:bg-[#ea580c] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Download / Print PDF
          </button>
        </div>
      </div>

      {/* ATS Score Checker Section on Top (Hidden when printing) */}
      <section id="ats" className="mx-auto mb-8 max-w-7xl print:hidden">
        <div className="overflow-hidden rounded-xl border border-[#cbd5e1] bg-white shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#e2e8f0] bg-[#0f2147] px-6 py-4 text-white">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#f97316]/20 text-[#fb923c]">
                <Sparkles className="h-4 w-4" />
              </span>
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#93c5fd]">
                  Resume Optimization · Agentic AI &amp; Tech
                </p>
                <h2 className="font-display text-lg font-bold text-white">
                  ATS Score &amp; Resume Audit
                </h2>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center rounded-md border border-white/20 bg-white/10 p-0.5 text-[11px] font-mono">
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
                    onClick={() => setProvider(m.id)}
                    className={`rounded px-2.5 py-1 transition-colors cursor-pointer ${
                      provider === m.id
                        ? "bg-[#f97316] text-white font-semibold"
                        : "text-[#cbd5e1] hover:text-white"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setAtsOpen((prev) => !prev)}
                className="inline-flex items-center gap-2 rounded-md bg-[#f97316] px-5 py-2.5 text-xs font-display font-medium uppercase tracking-wider text-white transition-colors hover:bg-white hover:text-[#0f2147] cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {atsOpen ? "Close ATS Checker" : "Check ATS Score"}
              </button>
            </div>
          </div>

          {atsOpen && (
            <div className="p-6 sm:p-7">
              {!isActivated ? (
                <form onSubmit={handleActivate} className="flex flex-wrap items-end gap-3">
                  <label className="flex-1 min-w-[260px] max-w-lg">
                    <span className="mb-1.5 flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-[#475569]">
                      <KeyRound className="h-3.5 w-3.5 text-[#f97316]" />
                      Enter Activation Code
                    </span>
                    <input
                      type="text"
                      value={activationCode}
                      onChange={(e) => {
                        setActivationCode(e.target.value);
                        setCodeError("");
                      }}
                      placeholder="Type activation code..."
                      className="w-full rounded-md border border-[#cbd5e1] bg-[#f8fafc] px-4 py-2.5 text-sm text-[#0f2147] placeholder:text-[#94a3b8] focus:border-[#f97316] focus:outline-none"
                    />
                  </label>
                  <button
                    type="submit"
                    className="shrink-0 rounded-md bg-[#0f2147] px-6 py-2.5 text-xs font-display font-medium uppercase tracking-wider text-white transition-colors hover:bg-[#ea580c] cursor-pointer"
                  >
                    Unlock
                  </button>
                  {codeError && (
                    <p className="w-full text-xs font-medium text-red-600">{codeError}</p>
                  )}
                </form>
              ) : (
                <div className="overflow-x-auto pb-1">
                  <div className="flex min-w-[820px] min-h-[340px] items-stretch gap-6">
                    {/* Left Panel: Job Description Input */}
                    <div className="flex w-[400px] shrink-0 flex-col justify-between rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-5">
                      <div>
                        <label className="mb-2 block font-mono text-xs font-semibold uppercase tracking-wider text-[#0f2147]">
                          1. Paste Job Description
                        </label>
                        <textarea
                          rows={10}
                          value={jobDescription}
                          onChange={(e) => setJobDescription(e.target.value)}
                          placeholder="Paste the full job description here to audit your resume..."
                          className="w-full rounded-md border border-[#cbd5e1] bg-white p-3.5 text-sm leading-relaxed text-[#0f2147] placeholder:text-[#94a3b8] focus:border-[#f97316] focus:outline-none"
                        />
                      </div>
                      <div className="mt-4 space-y-2">
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={handleAnalyzeAts}
                            disabled={!jobDescription.trim() || atsLoading || revamping}
                            className="inline-flex flex-1 items-center justify-center gap-2 rounded-md bg-[#ea580c] px-4 py-3 text-xs font-display font-medium uppercase tracking-wider text-white transition-colors hover:bg-[#0f2147] disabled:opacity-50 cursor-pointer"
                          >
                            {atsLoading ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Sparkles className="h-4 w-4" />
                            )}
                            {atsLoading ? "Auditing..." : "Generate ATS Score"}
                          </button>
                          {(atsLoading || revamping) && (
                            <button
                              type="button"
                              onClick={handleBreak}
                              className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-red-600 px-3.5 py-3 text-xs font-display font-medium uppercase tracking-wider text-white transition-colors hover:bg-red-700 cursor-pointer"
                            >
                              <Square className="h-3.5 w-3.5 fill-current" />
                              Break
                            </button>
                          )}
                        </div>
                        {atsError && (
                          <p className="text-xs font-medium text-red-600">{atsError}</p>
                        )}
                        {switchNotice.length > 0 && (
                          <div className="rounded-md border border-amber-300 bg-amber-50 p-2.5 text-[11px] text-amber-900">
                            <p className="flex items-center gap-1 font-semibold">
                              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                              Limit/error hit — switched model/key:
                            </p>
                            <p className="mt-0.5 text-[10px] leading-snug text-amber-800">
                              {switchNotice.slice(0, 3).join(" → ")}
                              {switchNotice.length > 3 ? ` (+${switchNotice.length - 3} more)` : ""}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Right Panel: Horizontal Score, Keywords & Critique */}
                    <div className="flex flex-1 flex-col justify-between rounded-lg border border-[#dbeafe] bg-[#f8fafc] p-6">
                      {!atsResult ? (
                        <div className="flex h-full flex-col items-center justify-center text-center text-[#64748b] py-12">
                          <Sparkles className="mb-3 h-8 w-8 text-[#f97316]" />
                          <p className="font-display text-base font-medium text-[#0f2147]">
                            Ready to audit your resume
                          </p>
                          <p className="mt-1.5 max-w-md text-sm">
                            Paste a job description on the left and click &ldquo;Generate ATS Score&rdquo; to see your match score, missing keywords, and what needs fixing.
                          </p>
                        </div>
                      ) : (
                        <div className="flex h-full flex-col justify-between space-y-5">
                          {/* Score Header */}
                          <div className="flex items-center justify-between gap-6 border-b border-[#e2e8f0] pb-4">
                            <div className="flex items-baseline gap-3">
                              <span className="font-display text-4xl font-bold text-[#0f2147]">
                                {atsResult.score}%
                              </span>
                              <span className="rounded-full bg-[#fff7ed] border border-[#fed7aa] px-3 py-1 text-xs font-semibold text-[#c2410c]">
                                {atsResult.score >= 75
                                  ? "Strong Match"
                                  : atsResult.score >= 50
                                    ? "Moderate Match"
                                    : "Needs Work"}
                              </span>
                              <span className="font-mono text-[11px] uppercase tracking-wider text-[#64748b]">
                                {atsResult.source === "gemini"
                                  ? `Gemini (${atsResult.usedModel || "3.5-flash"})`
                                  : atsResult.source === "groq"
                                    ? `Groq (${atsResult.usedModel || "gpt-oss-20b"})`
                                    : "Keyword Match"}
                              </span>
                            </div>
                            <div className="w-56 h-3 rounded-full bg-[#e2e8f0] overflow-hidden shrink-0">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-[#1d4ed8] to-[#f97316] transition-all duration-500"
                                style={{ width: `${atsResult.score}%` }}
                              />
                            </div>
                          </div>

                          {/* Horizontal Scrollable Keyword Strips */}
                          {(atsResult.matched.length > 0 || atsResult.missing.length > 0) && (
                            <div className="grid grid-cols-2 gap-5">
                              <div>
                                <p className="mb-2 flex items-center gap-1 font-mono text-[11px] uppercase tracking-wider text-[#1d4ed8]">
                                  <CheckCircle2 className="h-3.5 w-3.5" /> Matched
                                </p>
                                <div className="flex gap-1.5 overflow-x-auto pb-1">
                                  {atsResult.matched.map((kw) => (
                                    <span
                                      key={kw}
                                      className="shrink-0 rounded border border-[#bfdbfe] bg-[#eff6ff] px-2.5 py-1 text-xs font-medium text-[#1e3a8a]"
                                    >
                                      {kw}
                                    </span>
                                  ))}
                                </div>
                              </div>
                              <div>
                                <p className="mb-2 font-mono text-[11px] uppercase tracking-wider text-[#ea580c]">
                                  Missing (Add These)
                                </p>
                                <div className="flex gap-1.5 overflow-x-auto pb-1">
                                  {atsResult.missing.map((kw) => (
                                    <span
                                      key={kw}
                                      className="shrink-0 rounded border border-[#fed7aa] bg-[#fff7ed] px-2.5 py-1 text-xs font-medium text-[#c2410c]"
                                    >
                                      {kw}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            </div>
                          )}

                          {/* 2-Paragraph Actionable Audit */}
                          <div className="grid grid-cols-2 gap-5 border-t border-[#e2e8f0] pt-4">
                            <div className="rounded-lg border border-[#fecaca] bg-[#fef2f2]/60 p-4">
                              <p className="mb-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#b91c1c]">
                                What&apos;s Wrong / Holding Back Score
                              </p>
                              <p className="text-sm leading-relaxed text-[#334155]">
                                {atsResult.paragraph1}
                              </p>
                            </div>
                            <div className="rounded-lg border border-[#bfdbfe] bg-[#eff6ff]/60 p-4">
                              <p className="mb-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#1d4ed8]">
                                How to Fix &amp; Boost ATS
                              </p>
                              <p className="text-sm leading-relaxed text-[#334155]">
                                {atsResult.paragraph2}
                              </p>
                            </div>
                          </div>

                          {/* Revamp Resume CTA */}
                          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#e2e8f0] pt-4">
                            <div className="flex flex-wrap items-center gap-3">
                              <button
                                type="button"
                                onClick={handleRevamp}
                                disabled={revamping}
                                className="inline-flex items-center gap-2 rounded-md bg-[#0f2147] px-5 py-2.5 text-xs font-display font-medium uppercase tracking-wider text-white transition-colors hover:bg-[#ea580c] disabled:opacity-50 cursor-pointer"
                              >
                                {revamping ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Wand2 className="h-3.5 w-3.5 text-[#fb923c]" />
                                )}
                                {revamping ? "Revamping Resume..." : "Revamp Resume for This Job"}
                              </button>
                              {revampedStudent && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRevampedStudent(null);
                                    setRevampNotice("");
                                  }}
                                  className="inline-flex items-center gap-1.5 rounded-md border border-[#cbd5e1] bg-white px-3.5 py-2 text-xs font-display font-medium uppercase tracking-wider text-[#475569] hover:border-[#0f2147] hover:text-[#0f2147] cursor-pointer"
                                >
                                  <RotateCcw className="h-3.5 w-3.5" />
                                  Reset to Original
                                </button>
                              )}
                            </div>
                            {revampNotice && (
                              <p className="text-xs font-medium text-[#15803d]">{revampNotice}</p>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Resume + Right-Side Customizer Layout (Independent Scroll Panes) */}
      <div
        className={`mx-auto ${
          user && customizeOpen
            ? "grid max-w-7xl items-start gap-6 lg:h-[calc(100vh-7rem)] lg:grid-cols-12 lg:overflow-hidden print:block print:h-auto print:overflow-visible"
            : "max-w-[860px] print:block print:max-w-none"
        }`}
      >
        {/* Resume Sheet (Left when customizing, Centered otherwise) */}
        <article
          className={`${
            user && customizeOpen ? "lg:col-span-8 lg:h-full lg:overflow-y-auto" : ""
          } ${
            fontScale === "compact" ? "text-[92%]" : fontScale === "spacious" ? "text-[106%]" : ""
          } overflow-hidden rounded-lg bg-white shadow-xl ring-1 ring-[#0f2147]/10 print:block print:h-auto print:overflow-visible print:max-w-none print:rounded-none print:shadow-none print:ring-0`}
        >
        {/* Header Band — Deep Blue with Pinch of Orange */}
        <header className="border-b-4 border-[#f97316] bg-[#0f2147] px-8 py-7 text-white print:px-7 print:py-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="mb-1.5 flex items-center gap-2">
                <span className="inline-block h-2 w-2 rounded-full bg-[#f97316]" />
                <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#93c5fd]">
                  {student.profileType === "staff" ? "Curriculum Vitae" : "Resume"}
                </span>
              </div>
              <h1 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
                {student.name}
              </h1>
              <p className="mt-1 text-base font-medium text-[#fb923c]">{student.role}</p>
            </div>

            {validLinks.length > 0 && (
              <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-[#dbeafe] sm:max-w-[320px] sm:justify-end">
                {validLinks.map((link) => (
                  <li key={link.label}>
                    <a
                      href={link.href}
                      target={link.kind === "email" ? undefined : "_blank"}
                      rel={link.kind === "email" ? undefined : "noreferrer"}
                      className="inline-flex items-center gap-1.5 transition-colors hover:text-[#fb923c]"
                    >
                      {link.kind === "email" ? (
                        <Mail className="h-3 w-3 text-[#f97316]" />
                      ) : (
                        <Globe className="h-3 w-3 text-[#f97316]" />
                      )}
                      <span>{formatHrefLabel(link.href)}</span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </header>

        {/* Body Grid (switches to block on print so multi-page A4 flows cleanly) */}
        <div className="grid grid-cols-1 md:grid-cols-12 print:block">
          {/* Main Column */}
          <div className="space-y-6 p-7 md:col-span-8 print:col-span-8 print:p-6">
            {/* Summary */}
            {visibleSections.summary && (student.shortIntroduction || student.about) && (
              <section>
                <h2 className="mb-2.5 flex items-center gap-2 border-b border-[#e2e8f0] pb-1.5 font-display text-xs font-bold uppercase tracking-[0.14em] text-[#0f2147]">
                  <span className="inline-block h-2.5 w-1 rounded-full bg-[#f97316]" />
                  Profile Summary
                </h2>
                {student.shortIntroduction && (
                  <p className="text-[13px] leading-relaxed text-[#334155]">
                    {student.shortIntroduction}
                  </p>
                )}
                {student.about && student.about !== student.shortIntroduction && (
                  <p className="mt-2 text-[13px] leading-relaxed text-[#475569]">
                    {student.about}
                  </p>
                )}
              </section>
            )}

            {/* Experience */}
            {visibleSections.experience && student.experience && student.experience.length > 0 && (
              <section>
                <h2 className="mb-3 flex items-center gap-2 border-b border-[#e2e8f0] pb-1.5 font-display text-xs font-bold uppercase tracking-[0.14em] text-[#0f2147]">
                  <span className="inline-block h-2.5 w-1 rounded-full bg-[#f97316]" />
                  Experience
                </h2>
                <div className="space-y-4">
                  {student.experience.map((exp, idx) => (
                    <div key={idx} className="relative pl-3.5 border-l-2 border-[#bfdbfe] break-inside-avoid">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h3 className="font-display text-sm font-semibold text-[#0f2147]">
                          {exp.role}
                        </h3>
                        <span className="rounded bg-[#eff6ff] px-2 py-0.5 font-mono text-[10px] font-medium text-[#1d4ed8]">
                          {exp.duration}
                        </span>
                      </div>
                      <p className="text-xs font-medium text-[#ea580c]">{exp.organization}</p>
                      {exp.description && (
                        <p className="mt-1 text-[12.5px] leading-relaxed text-[#475569]">
                          {exp.description}
                        </p>
                      )}
                      {exp.responsibilities && exp.responsibilities.length > 0 && (
                        <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-[12px] leading-relaxed text-[#334155]">
                          {exp.responsibilities.map((r, rIdx) => (
                            <li key={rIdx}>{r}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Projects */}
            {visibleSections.projects && student.projects && student.projects.length > 0 && (
              <section>
                <h2 className="mb-3 flex items-center gap-2 border-b border-[#e2e8f0] pb-1.5 font-display text-xs font-bold uppercase tracking-[0.14em] text-[#0f2147]">
                  <span className="inline-block h-2.5 w-1 rounded-full bg-[#f97316]" />
                  Selected Projects
                </h2>
                <div className="space-y-4">
                  {student.projects.map((proj, idx) => (
                    <div key={idx} className="relative pl-3.5 border-l-2 border-[#fed7aa] break-inside-avoid">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h3 className="font-display text-sm font-semibold text-[#0f2147]">
                          {proj.name}
                          {!isPlaceholder(proj.projectLink) && (
                            <a
                              href={proj.projectLink}
                              target="_blank"
                              rel="noreferrer"
                              className="ml-2 inline-flex items-center gap-0.5 text-[11px] font-normal text-[#ea580c] hover:underline print:hidden"
                            >
                              Link <ExternalLink className="h-2.5 w-2.5" />
                            </a>
                          )}
                        </h3>
                        {proj.category && (
                          <span className="font-mono text-[10px] font-medium uppercase tracking-wider text-[#1e40af]">
                            {proj.category}
                          </span>
                        )}
                      </div>
                      {proj.role && (
                        <p className="text-[11.5px] font-medium text-[#64748b]">{proj.role}</p>
                      )}
                      {proj.description && (
                        <p className="mt-1 text-[12.5px] leading-relaxed text-[#334155]">
                          {proj.description}
                        </p>
                      )}
                      {proj.features && proj.features.length > 0 && (
                        <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[12px] text-[#475569]">
                          {proj.features.slice(0, 3).map((f, fIdx) => (
                            <li key={fIdx}>{f}</li>
                          ))}
                        </ul>
                      )}
                      {proj.technologies && proj.technologies.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {proj.technologies.map((tech, tIdx) => (
                            <span
                              key={tIdx}
                              className="rounded border border-[#dbeafe] bg-[#eff6ff] px-1.5 py-0.5 text-[10px] font-medium text-[#1e3a8a]"
                            >
                              {tech}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>

          {/* Sidebar Column */}
          <aside className="space-y-6 border-t border-[#e2e8f0] bg-[#f8fafc] p-7 md:col-span-4 md:border-l md:border-t-0 print:col-span-4 print:border-l print:border-t-0 print:p-6">
            {/* Education */}
            {visibleSections.education && student.education && student.education.length > 0 && (
              <section>
                <h2 className="mb-2.5 flex items-center gap-2 border-b border-[#e2e8f0] pb-1.5 font-display text-xs font-bold uppercase tracking-[0.14em] text-[#0f2147]">
                  <span className="inline-block h-2.5 w-1 rounded-full bg-[#1d4ed8]" />
                  Education
                </h2>
                <div className="space-y-3">
                  {student.education.map((edu, idx) => (
                    <div key={idx} className="break-inside-avoid">
                      <h3 className="font-display text-[13px] font-semibold text-[#0f2147]">
                        {edu.degree}
                      </h3>
                      <p className="text-xs font-medium text-[#ea580c]">{edu.institution}</p>
                      <p className="font-mono text-[10.5px] text-[#64748b]">{edu.years}</p>
                      {edu.details && (
                        <p className="mt-1 text-[11.5px] leading-relaxed text-[#475569]">
                          {edu.details}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Skills */}
            {visibleSections.skills && student.skills && student.skills.length > 0 && (
              <section>
                <h2 className="mb-2.5 flex items-center gap-2 border-b border-[#e2e8f0] pb-1.5 font-display text-xs font-bold uppercase tracking-[0.14em] text-[#0f2147]">
                  <span className="inline-block h-2.5 w-1 rounded-full bg-[#1d4ed8]" />
                  Skills
                </h2>
                <div className="space-y-3">
                  {student.skills.map((group, idx) => (
                    <div key={idx} className="break-inside-avoid">
                      <h3 className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-[#1e3a8a]">
                        {group.name}
                      </h3>
                      <div className="flex flex-wrap gap-1.5">
                        {group.items.map((item, iIdx) => (
                          <span
                            key={iIdx}
                            className="rounded border border-[#cbd5e1] bg-white px-2 py-0.5 text-[11px] font-medium text-[#1e293b]"
                          >
                            {item}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Achievements */}
            {visibleSections.achievements && student.achievements && student.achievements.length > 0 && (
              <section>
                <h2 className="mb-2.5 flex items-center gap-2 border-b border-[#e2e8f0] pb-1.5 font-display text-xs font-bold uppercase tracking-[0.14em] text-[#0f2147]">
                  <span className="inline-block h-2.5 w-1 rounded-full bg-[#f97316]" />
                  Achievements
                </h2>
                <div className="space-y-2.5">
                  {student.achievements.map((ach, idx) => (
                    <div key={idx} className="break-inside-avoid">
                      <h3 className="text-[12.5px] font-semibold text-[#0f2147]">{ach.title}</h3>
                      <p className="text-[11px] font-medium text-[#ea580c]">
                        {ach.organization}
                        {ach.year ? ` · ${ach.year}` : ""}
                      </p>
                      {ach.description && (
                        <p className="mt-0.5 text-[11.5px] leading-snug text-[#475569]">
                          {ach.description}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Learning / Focus Areas */}
            {visibleSections.focus && student.learningInterests && student.learningInterests.length > 0 && (
              <section>
                <h2 className="mb-2.5 flex items-center gap-2 border-b border-[#e2e8f0] pb-1.5 font-display text-xs font-bold uppercase tracking-[0.14em] text-[#0f2147]">
                  <span className="inline-block h-2.5 w-1 rounded-full bg-[#f97316]" />
                  Focus Areas
                </h2>
                <div className="flex flex-wrap gap-1.5">
                  {student.learningInterests.map((topic, idx) => (
                    <span
                      key={idx}
                      className="rounded-full bg-[#fff7ed] border border-[#fed7aa] px-2.5 py-0.5 text-[11px] font-medium text-[#c2410c]"
                    >
                      {topic}
                    </span>
                  ))}
                </div>
              </section>
            )}
          </aside>
        </div>
        </article>

        {/* Right-Side Customize Resume Panel (Independent Scroll, Hidden when printing) */}
        {user && customizeOpen && (
          <aside className="rounded-xl border border-[#cbd5e1] bg-white p-5 shadow-md lg:col-span-4 lg:h-full lg:overflow-y-auto print:hidden space-y-5">
            <div className="flex items-center justify-between gap-2 border-b border-[#e2e8f0] pb-3">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#ea580c]">
                  Resume Customizer (Saved Locally)
                </p>
                <h2 className="font-display text-sm font-bold text-[#0f2147]">
                  Sections, Items &amp; Copy
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setVisibleSections({
                    summary: true,
                    experience: true,
                    projects: true,
                    education: true,
                    skills: true,
                    achievements: true,
                    focus: true,
                  });
                  setHiddenExp([]);
                  setHiddenProj([]);
                  setHiddenEdu([]);
                  setHiddenSkills([]);
                  setHiddenAch([]);
                  setFontScale("normal");
                  setCustomDraft(null);
                  try {
                    localStorage.removeItem(storageKey);
                  } catch {
                    // ignore
                  }
                }}
                className="inline-flex items-center gap-1 rounded border border-[#cbd5e1] bg-[#f8fafc] px-2.5 py-1 text-[10px] font-display uppercase tracking-wider text-[#475569] hover:border-[#0f2147] hover:text-[#0f2147] cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" /> Reset
              </button>
            </div>

            {/* Customizer Sub-Tabs */}
            <div className="flex flex-wrap gap-1 border-b border-[#e2e8f0] pb-3">
              {(
                [
                  ["basics", "Basics"],
                  ["exp", "Experience"],
                  ["projects", "Projects"],
                  ["edu", "Education"],
                  ["skills", "Skills"],
                  ["ach", "Achievements"],
                  ["visibility", "Show/Hide"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setCustomTab(id)}
                  className={`rounded px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider transition-colors cursor-pointer ${
                    customTab === id
                      ? "bg-[#0f2147] text-white font-semibold"
                      : "bg-[#f8fafc] text-[#475569] hover:text-[#0f2147]"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {customTab === "basics" && (
              <div className="space-y-3">
                <label className="block">
                  <span className="mb-1 block font-mono text-[10px] font-semibold uppercase tracking-wider text-[#0f2147]">
                    Name
                  </span>
                  <input
                    type="text"
                    value={baseStudent.name}
                    onChange={(e) => updateDraft({ name: e.target.value })}
                    className="w-full rounded-md border border-[#cbd5e1] bg-[#f8fafc] px-3 py-1.5 text-xs text-[#0f2147] focus:border-[#f97316] focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block font-mono text-[10px] font-semibold uppercase tracking-wider text-[#0f2147]">
                    Target Role
                  </span>
                  <input
                    type="text"
                    value={baseStudent.role}
                    onChange={(e) => updateDraft({ role: e.target.value })}
                    className="w-full rounded-md border border-[#cbd5e1] bg-[#f8fafc] px-3 py-1.5 text-xs text-[#0f2147] focus:border-[#f97316] focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block font-mono text-[10px] font-semibold uppercase tracking-wider text-[#0f2147]">
                    Summary Intro
                  </span>
                  <textarea
                    rows={3}
                    value={baseStudent.shortIntroduction}
                    onChange={(e) => updateDraft({ shortIntroduction: e.target.value })}
                    className="w-full rounded-md border border-[#cbd5e1] bg-[#f8fafc] p-2.5 text-xs text-[#0f2147] focus:border-[#f97316] focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block font-mono text-[10px] font-semibold uppercase tracking-wider text-[#0f2147]">
                    About Paragraph
                  </span>
                  <textarea
                    rows={3}
                    value={baseStudent.about}
                    onChange={(e) => updateDraft({ about: e.target.value })}
                    className="w-full rounded-md border border-[#cbd5e1] bg-[#f8fafc] p-2.5 text-xs text-[#0f2147] focus:border-[#f97316] focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block font-mono text-[10px] font-semibold uppercase tracking-wider text-[#0f2147]">
                    Focus Areas (comma separated)
                  </span>
                  <input
                    type="text"
                    value={(baseStudent.learningInterests || []).join(", ")}
                    onChange={(e) =>
                      updateDraft({
                        learningInterests: e.target.value.split(",").map((s) => s.trimStart()),
                      })
                    }
                    className="w-full rounded-md border border-[#cbd5e1] bg-[#f8fafc] px-3 py-1.5 text-xs text-[#0f2147] focus:border-[#f97316] focus:outline-none"
                  />
                </label>
              </div>
            )}

            {customTab === "exp" && (
              <div className="space-y-4">
                {(baseStudent.experience || []).map((exp, idx) => {
                  const patchExp = (patch: Partial<typeof exp>) => {
                    const next = [...(baseStudent.experience || [])];
                    next[idx] = { ...exp, ...patch };
                    updateDraft({ experience: next });
                  };
                  return (
                    <div key={idx} className="space-y-2 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-3">
                      <p className="font-mono text-[10px] font-semibold uppercase text-[#ea580c]">
                        Experience {idx + 1}
                      </p>
                      <input
                        type="text"
                        placeholder="Role"
                        value={exp.role}
                        onChange={(e) => patchExp({ role: e.target.value })}
                        className="w-full rounded border border-[#cbd5e1] bg-white px-2.5 py-1.5 text-xs text-[#0f2147]"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          placeholder="Organization"
                          value={exp.organization}
                          onChange={(e) => patchExp({ organization: e.target.value })}
                          className="w-full rounded border border-[#cbd5e1] bg-white px-2.5 py-1.5 text-xs text-[#0f2147]"
                        />
                        <input
                          type="text"
                          placeholder="Duration"
                          value={exp.duration}
                          onChange={(e) => patchExp({ duration: e.target.value })}
                          className="w-full rounded border border-[#cbd5e1] bg-white px-2.5 py-1.5 text-xs text-[#0f2147]"
                        />
                      </div>
                      <textarea
                        rows={2}
                        placeholder="Description"
                        value={exp.description}
                        onChange={(e) => patchExp({ description: e.target.value })}
                        className="w-full rounded border border-[#cbd5e1] bg-white p-2 text-xs text-[#0f2147]"
                      />
                      <textarea
                        rows={3}
                        placeholder="Responsibilities (one per line)"
                        value={(exp.responsibilities || []).join("\n")}
                        onChange={(e) => patchExp({ responsibilities: e.target.value.split("\n") })}
                        className="w-full rounded border border-[#cbd5e1] bg-white p-2 text-xs text-[#0f2147]"
                      />
                    </div>
                  );
                })}
              </div>
            )}

            {customTab === "projects" && (
              <div className="space-y-4">
                {(baseStudent.projects || []).map((proj, idx) => {
                  const patchProj = (patch: Partial<typeof proj>) => {
                    const next = [...(baseStudent.projects || [])];
                    next[idx] = { ...proj, ...patch };
                    updateDraft({ projects: next });
                  };
                  return (
                    <div key={idx} className="space-y-2 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-3">
                      <p className="font-mono text-[10px] font-semibold uppercase text-[#ea580c]">
                        Project {idx + 1}
                      </p>
                      <input
                        type="text"
                        placeholder="Project Name"
                        value={proj.name}
                        onChange={(e) => patchProj({ name: e.target.value })}
                        className="w-full rounded border border-[#cbd5e1] bg-white px-2.5 py-1.5 text-xs text-[#0f2147]"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          placeholder="Category"
                          value={proj.category}
                          onChange={(e) => patchProj({ category: e.target.value })}
                          className="w-full rounded border border-[#cbd5e1] bg-white px-2.5 py-1.5 text-xs text-[#0f2147]"
                        />
                        <input
                          type="text"
                          placeholder="Role"
                          value={proj.role || ""}
                          onChange={(e) => patchProj({ role: e.target.value })}
                          className="w-full rounded border border-[#cbd5e1] bg-white px-2.5 py-1.5 text-xs text-[#0f2147]"
                        />
                      </div>
                      <textarea
                        rows={2}
                        placeholder="Description"
                        value={proj.description}
                        onChange={(e) => patchProj({ description: e.target.value })}
                        className="w-full rounded border border-[#cbd5e1] bg-white p-2 text-xs text-[#0f2147]"
                      />
                      <textarea
                        rows={2}
                        placeholder="Key Features (one per line)"
                        value={(proj.features || []).join("\n")}
                        onChange={(e) => patchProj({ features: e.target.value.split("\n") })}
                        className="w-full rounded border border-[#cbd5e1] bg-white p-2 text-xs text-[#0f2147]"
                      />
                      <input
                        type="text"
                        placeholder="Technologies (comma separated)"
                        value={(proj.technologies || []).join(", ")}
                        onChange={(e) =>
                          patchProj({ technologies: e.target.value.split(",").map((s) => s.trimStart()) })
                        }
                        className="w-full rounded border border-[#cbd5e1] bg-white px-2.5 py-1.5 text-xs text-[#0f2147]"
                      />
                    </div>
                  );
                })}
              </div>
            )}

            {customTab === "edu" && (
              <div className="space-y-4">
                {(baseStudent.education || []).map((edu, idx) => {
                  const patchEdu = (patch: Partial<typeof edu>) => {
                    const next = [...(baseStudent.education || [])];
                    next[idx] = { ...edu, ...patch };
                    updateDraft({ education: next });
                  };
                  return (
                    <div key={idx} className="space-y-2 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-3">
                      <p className="font-mono text-[10px] font-semibold uppercase text-[#ea580c]">
                        Education {idx + 1}
                      </p>
                      <input
                        type="text"
                        placeholder="Degree"
                        value={edu.degree}
                        onChange={(e) => patchEdu({ degree: e.target.value })}
                        className="w-full rounded border border-[#cbd5e1] bg-white px-2.5 py-1.5 text-xs text-[#0f2147]"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          placeholder="Institution"
                          value={edu.institution}
                          onChange={(e) => patchEdu({ institution: e.target.value })}
                          className="w-full rounded border border-[#cbd5e1] bg-white px-2.5 py-1.5 text-xs text-[#0f2147]"
                        />
                        <input
                          type="text"
                          placeholder="Years"
                          value={edu.years}
                          onChange={(e) => patchEdu({ years: e.target.value })}
                          className="w-full rounded border border-[#cbd5e1] bg-white px-2.5 py-1.5 text-xs text-[#0f2147]"
                        />
                      </div>
                      <textarea
                        rows={2}
                        placeholder="Details / Coursework"
                        value={edu.details}
                        onChange={(e) => patchEdu({ details: e.target.value })}
                        className="w-full rounded border border-[#cbd5e1] bg-white p-2 text-xs text-[#0f2147]"
                      />
                    </div>
                  );
                })}
              </div>
            )}

            {customTab === "skills" && (
              <div className="space-y-3">
                {(baseStudent.skills || []).map((sk, idx) => {
                  const patchSkill = (patch: Partial<typeof sk>) => {
                    const next = [...(baseStudent.skills || [])];
                    next[idx] = { ...sk, ...patch };
                    updateDraft({ skills: next });
                  };
                  return (
                    <div key={idx} className="space-y-2 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-3">
                      <input
                        type="text"
                        placeholder="Category"
                        value={sk.name}
                        onChange={(e) => patchSkill({ name: e.target.value })}
                        className="w-full rounded border border-[#cbd5e1] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0f2147]"
                      />
                      <input
                        type="text"
                        placeholder="Skills (comma separated)"
                        value={(sk.items || []).join(", ")}
                        onChange={(e) =>
                          patchSkill({ items: e.target.value.split(",").map((s) => s.trimStart()) })
                        }
                        className="w-full rounded border border-[#cbd5e1] bg-white px-2.5 py-1.5 text-xs text-[#0f2147]"
                      />
                    </div>
                  );
                })}
              </div>
            )}

            {customTab === "ach" && (
              <div className="space-y-3">
                {(baseStudent.achievements || []).map((ach, idx) => {
                  const patchAch = (patch: Partial<typeof ach>) => {
                    const next = [...(baseStudent.achievements || [])];
                    next[idx] = { ...ach, ...patch };
                    updateDraft({ achievements: next });
                  };
                  return (
                    <div key={idx} className="space-y-2 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-3">
                      <input
                        type="text"
                        placeholder="Title"
                        value={ach.title}
                        onChange={(e) => patchAch({ title: e.target.value })}
                        className="w-full rounded border border-[#cbd5e1] bg-white px-2.5 py-1.5 text-xs text-[#0f2147]"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          placeholder="Organization"
                          value={ach.organization}
                          onChange={(e) => patchAch({ organization: e.target.value })}
                          className="w-full rounded border border-[#cbd5e1] bg-white px-2.5 py-1.5 text-xs text-[#0f2147]"
                        />
                        <input
                          type="text"
                          placeholder="Year"
                          value={ach.year}
                          onChange={(e) => patchAch({ year: e.target.value })}
                          className="w-full rounded border border-[#cbd5e1] bg-white px-2.5 py-1.5 text-xs text-[#0f2147]"
                        />
                      </div>
                      <textarea
                        rows={2}
                        placeholder="Description"
                        value={ach.description}
                        onChange={(e) => patchAch({ description: e.target.value })}
                        className="w-full rounded border border-[#cbd5e1] bg-white p-2 text-xs text-[#0f2147]"
                      />
                    </div>
                  );
                })}
              </div>
            )}

            {customTab === "visibility" && (
            <div className="space-y-4">

            <div>
              <p className="mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#0f2147]">
                Density / Scale
              </p>
              <div className="inline-flex rounded-md border border-[#cbd5e1] bg-[#f8fafc] p-0.5 text-[11px] font-mono">
                {(["compact", "normal", "spacious"] as const).map((sc) => (
                  <button
                    key={sc}
                    type="button"
                    onClick={() => setFontScale(sc)}
                    className={`rounded px-2.5 py-1 capitalize transition-colors cursor-pointer ${
                      fontScale === sc
                        ? "bg-[#0f2147] text-white font-semibold"
                        : "text-[#475569] hover:text-[#0f2147]"
                    }`}
                  >
                    {sc}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#0f2147]">
                Include Sections
              </p>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ["summary", "Summary"],
                    ["experience", "Experience"],
                    ["projects", "Projects"],
                    ["education", "Education"],
                    ["skills", "Skills"],
                    ["achievements", "Achievements"],
                    ["focus", "Focus"],
                  ] as const
                ).map(([key, label]) => {
                  const active = visibleSections[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() =>
                        setVisibleSections((prev) => ({ ...prev, [key]: !prev[key] }))
                      }
                      className={`rounded border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                        active
                          ? "border-[#1d4ed8] bg-[#eff6ff] text-[#1e3a8a]"
                          : "border-[#cbd5e1] bg-[#f8fafc] text-[#94a3b8] line-through"
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            {(baseStudent.experience || []).length > 0 && (
              <div>
                <p className="mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#0f2147]">
                  Keep Experience
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {(baseStudent.experience || []).map((exp, idx) => {
                    const kept = !hiddenExp.includes(idx);
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() =>
                          setHiddenExp((prev) =>
                            prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
                          )
                        }
                        className={`rounded border px-2 py-0.5 text-[11px] transition-colors cursor-pointer ${
                          kept
                            ? "border-[#fed7aa] bg-[#fff7ed] text-[#c2410c] font-medium"
                            : "border-[#e2e8f0] bg-[#f8fafc] text-[#94a3b8] line-through"
                        }`}
                      >
                        {exp.role || exp.organization || `Exp ${idx + 1}`}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {(baseStudent.projects || []).length > 0 && (
              <div>
                <p className="mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#0f2147]">
                  Keep Projects
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {(baseStudent.projects || []).map((proj, idx) => {
                    const kept = !hiddenProj.includes(idx);
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() =>
                          setHiddenProj((prev) =>
                            prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
                          )
                        }
                        className={`rounded border px-2 py-0.5 text-[11px] transition-colors cursor-pointer ${
                          kept
                            ? "border-[#fed7aa] bg-[#fff7ed] text-[#c2410c] font-medium"
                            : "border-[#e2e8f0] bg-[#f8fafc] text-[#94a3b8] line-through"
                        }`}
                      >
                        {proj.name || `Project ${idx + 1}`}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {(baseStudent.education || []).length > 0 && (
              <div>
                <p className="mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#0f2147]">
                  Keep Education
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {(baseStudent.education || []).map((edu, idx) => {
                    const kept = !hiddenEdu.includes(idx);
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() =>
                          setHiddenEdu((prev) =>
                            prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
                          )
                        }
                        className={`rounded border px-2 py-0.5 text-[11px] transition-colors cursor-pointer ${
                          kept
                            ? "border-[#fed7aa] bg-[#fff7ed] text-[#c2410c] font-medium"
                            : "border-[#e2e8f0] bg-[#f8fafc] text-[#94a3b8] line-through"
                        }`}
                      >
                        {edu.degree || edu.institution || `Edu ${idx + 1}`}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {(baseStudent.skills || []).length > 0 && (
              <div>
                <p className="mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#0f2147]">
                  Keep Skill Groups
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {(baseStudent.skills || []).map((sk, idx) => {
                    const kept = !hiddenSkills.includes(idx);
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() =>
                          setHiddenSkills((prev) =>
                            prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
                          )
                        }
                        className={`rounded border px-2 py-0.5 text-[11px] transition-colors cursor-pointer ${
                          kept
                            ? "border-[#fed7aa] bg-[#fff7ed] text-[#c2410c] font-medium"
                            : "border-[#e2e8f0] bg-[#f8fafc] text-[#94a3b8] line-through"
                        }`}
                      >
                        {sk.name || `Group ${idx + 1}`}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {(baseStudent.achievements || []).length > 0 && (
              <div>
                <p className="mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#0f2147]">
                  Keep Achievements
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {(baseStudent.achievements || []).map((ach, idx) => {
                    const kept = !hiddenAch.includes(idx);
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() =>
                          setHiddenAch((prev) =>
                            prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
                          )
                        }
                        className={`rounded border px-2 py-0.5 text-[11px] transition-colors cursor-pointer ${
                          kept
                            ? "border-[#fed7aa] bg-[#fff7ed] text-[#c2410c] font-medium"
                            : "border-[#e2e8f0] bg-[#f8fafc] text-[#94a3b8] line-through"
                        }`}
                      >
                        {ach.title || `Achievement ${idx + 1}`}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            </div>
            )}
          </aside>
        )}
      </div>

      {/* Bottom Print Hint */}
      <p className="mx-auto mt-4 flex max-w-[860px] items-center justify-center gap-1.5 text-center text-xs text-[#64748b] print:hidden">
        <Printer className="h-3.5 w-3.5 text-[#f97316]" />
        Tip: Click &ldquo;Download / Print PDF&rdquo; and choose &ldquo;Save as PDF&rdquo; with Background Graphics enabled.
      </p>
    </div>
  );
}
