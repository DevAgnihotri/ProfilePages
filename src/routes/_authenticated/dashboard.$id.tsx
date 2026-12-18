import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, Check, Eye, Loader2, Plus, Save, Trash2, X } from "lucide-react";
import { profileByIdQuery, slugify } from "@/lib/profiles";
import { sampleStudent, type StudentData } from "@/data/student";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/dashboard/$id")({
  head: () => ({ meta: [{ title: "Edit profile — Dashboard" }, { name: "robots", content: "noindex" }] }),
  component: Dashboard,
});

type Data = StudentData;
const sections = ["Basics", "Links", "Skills", "Projects", "Education", "Experience", "Achievements", "Learning", "Resume"] as const;

const inputCls = "w-full rounded-md border border-border bg-card px-3.5 py-2.5 text-base sm:text-sm text-obsidian placeholder:text-dust focus:border-orange focus:ring-1 focus:ring-orange focus:outline-none transition-colors";

function Field({ label, value, onChange, area, placeholder }: { label: string; value: string; onChange: (v: string) => void; area?: boolean; placeholder?: string }) {
  return (
    <label className="block w-full">
      <span className="label-mono mb-1.5 block text-xs text-graphite uppercase tracking-wider">{label}</span>
      {area ? (
        <textarea rows={4} className={inputCls} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input className={inputCls} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      )}
    </label>
  );
}
const toList = (v: string, sep = ",") => v.split(sep).map((x) => (sep === "," ? x.trimStart() : x));

function ListEditor<T>({ items, onChange, blank, render, label }: {
  items: T[]; onChange: (v: T[]) => void; blank: T; label: string;
  render: (item: T, set: (patch: Partial<T>) => void) => ReactNode;
}) {
  return (
    <div className="space-y-4">
      {items.map((it, i) => (
        <div key={i} className="relative rounded-lg border border-border bg-snow/80 p-4 sm:p-5 transition-shadow">
          <div className="mb-4 flex items-center justify-between border-b border-border/60 pb-3">
            <span className="label-mono font-medium text-orange text-xs tracking-wider uppercase">{label} {String(i + 1).padStart(2, "0")}</span>
            <button
              type="button"
              aria-label="Remove item"
              onClick={() => onChange(items.filter((_, j) => j !== i))}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-graphite hover:bg-destructive/10 hover:text-destructive transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="grid gap-4 grid-cols-1 md:grid-cols-2">
            {render(it, (patch) => onChange(items.map((x, j) => (j === i ? { ...x, ...patch } : x))))}
          </div>
        </div>
      ))}
      <button
        type="button"
        onClick={() => onChange([...items, structuredClone(blank)])}
        className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-md border border-dashed border-obsidian/30 px-5 py-3 font-display text-xs uppercase tracking-[0.1em] text-obsidian hover:border-orange hover:text-orange hover:bg-orange/5 transition-all"
      >
        <Plus className="h-4 w-4" /> Add {label.toLowerCase()}
      </button>
    </div>
  );
}

function Dashboard() {
  const { id } = Route.useParams();
  const { isAdmin, loading } = useAuth();
  const { data: row, isLoading } = useQuery(profileByIdQuery(id));
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [d, setD] = useState<Data | null>(null);
  const [slug, setSlug] = useState("");
  const [tab, setTab] = useState<(typeof sections)[number]>("Basics");
  const [status, setStatus] = useState("");
  const [saving, setSaving] = useState(false);
  const tabListRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (row) { setD({ ...sampleStudent, ...(row.data as Data) }); setSlug(row.slug); }
  }, [row]);

  // Scroll active tab into view on mobile
  const handleTabChange = (s: (typeof sections)[number]) => {
    setTab(s);
    if (tabListRef.current) {
      const activeBtn = tabListRef.current.querySelector(`[data-section="${s}"]`);
      if (activeBtn) {
        activeBtn.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
      }
    }
  };

  if (loading || isLoading || (row && !d)) return <Shell><p className="text-graphite py-10 text-center">Loading profile…</p></Shell>;
  if (!isAdmin) return <Shell><div className="text-center py-10"><p className="text-graphite">Only admins can edit profiles.</p><Link to="/" className="mt-3 inline-block text-orange underline">Return to all profiles</Link></div></Shell>;
  if (!row || !d) return <Shell><p className="text-graphite py-10 text-center">Profile not found.</p></Shell>;

  const set = (patch: Partial<Data>) => setD({ ...d, ...patch });

  const clean = (x: Data): Data => ({
    ...x,
    skills: x.skills.map((s) => ({ ...s, items: s.items.map((i) => i.trim()).filter(Boolean) })),
    projects: x.projects.map((p) => ({ ...p, technologies: p.technologies.map((t) => t.trim()).filter(Boolean), features: p.features.map((f) => f.trim()).filter(Boolean) })),
    experience: x.experience.map((e) => ({ ...e, responsibilities: e.responsibilities.map((r) => r.trim()).filter(Boolean) })),
    learningInterests: x.learningInterests.map((t) => t.trim()).filter(Boolean),
  });

  const save = async () => {
    setSaving(true);
    setStatus("Saving…");
    const newSlug = slugify(slug);
    const { error } = await supabase.from("student_profiles").update({ slug: newSlug, data: clean(d) as never }).eq("id", id);
    setSaving(false);
    if (error) {
      setStatus(error.message.includes("duplicate") ? "That web address is already used by another profile." : error.message);
      return;
    }
    setSlug(newSlug);
    qc.invalidateQueries({ queryKey: ["profiles"] });
    qc.invalidateQueries({ queryKey: ["profile"] });
    setStatus("Saved ✓");
    setTimeout(() => setStatus(""), 4000);
  };

  const remove = async () => {
    if (!confirm("Delete this profile permanently?")) return;
    const { error } = await supabase.from("student_profiles").delete().eq("id", id);
    if (error) return setStatus(error.message);
    qc.invalidateQueries({ queryKey: ["profiles"] });
    navigate({ to: "/" });
  };

  return (
    <Shell
      actions={
        <div className="flex items-center gap-2 sm:gap-3">
          {status && (
            <span className={`text-xs font-mono px-2.5 py-1 rounded ${status.includes("Saved") ? "bg-orange/20 text-orange" : "bg-destructive/20 text-destructive"} max-w-[120px] sm:max-w-xs truncate`}>
              {status}
            </span>
          )}
          <Link
            to="/p/$slug"
            params={{ slug: row.slug }}
            target="_blank"
            className="inline-flex items-center gap-1.5 rounded-md border border-snow/30 px-3 py-2 font-display text-xs uppercase tracking-[0.08em] text-snow hover:border-orange hover:text-orange transition-colors"
          >
            <Eye className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Preview</span>
          </Link>
          <button
            onClick={save}
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-md bg-orange px-3.5 py-2 font-display text-xs uppercase tracking-[0.08em] text-azure hover:bg-snow hover:text-obsidian disabled:opacity-50 transition-colors shadow-xs"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            <span>{saving ? "Saving…" : "Save"}</span>
          </button>
        </div>
      }
    >
      <div className="grid gap-6 lg:grid-cols-[240px_1fr] lg:gap-8 pb-20 lg:pb-0">
        {/* Navigation Tabs */}
        <nav aria-label="Sections" className="lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-xl border border-border bg-card p-2 sm:p-2.5 shadow-xs">
            <ul ref={tabListRef} className="flex gap-1.5 overflow-x-auto no-scrollbar scroll-smooth lg:flex-col">
              {sections.map((s, i) => (
                <li key={s} className="shrink-0 lg:w-full">
                  <button
                    data-section={s}
                    onClick={() => handleTabChange(s)}
                    className={`flex items-center gap-2.5 whitespace-nowrap rounded-lg px-3 py-2 text-left font-display text-xs sm:text-sm font-medium transition-all ${
                      tab === s
                        ? "bg-obsidian text-snow shadow-xs"
                        : "text-graphite hover:bg-snow hover:text-obsidian"
                    }`}
                  >
                    <span className={`label-mono text-xs ${tab === s ? "text-orange" : "text-dust"}`}>
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span>{s}</span>
                  </button>
                </li>
              ))}
            </ul>

            <div className="hidden border-t border-border mt-4 pt-3 lg:block">
              <button
                onClick={remove}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-display text-graphite hover:bg-destructive/10 hover:text-destructive transition-colors"
              >
                <Trash2 className="h-4 w-4" /> Delete profile
              </button>
            </div>
          </div>
        </nav>

        {/* Editor Form Section */}
        <section className="rounded-xl border border-border bg-card p-5 sm:p-7 md:p-9 shadow-xs">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-border/80 pb-4">
            <div>
              <p className="label-mono text-xs text-orange uppercase tracking-wider">Editing Section</p>
              <h2 className="font-display text-2xl sm:text-3xl font-medium text-obsidian mt-0.5">{tab}</h2>
            </div>
            <span className="label-mono text-xs text-dust rounded bg-snow px-2.5 py-1 border border-border">
              {sections.indexOf(tab) + 1} of {sections.length}
            </span>
          </div>

          {tab === "Basics" && (
            <div className="grid gap-4 sm:gap-5 grid-cols-1 md:grid-cols-2">
              <Field label="Full name" value={d.name} onChange={(v) => set({ name: v })} />
              <Field label="Web address (slug)" value={slug} onChange={setSlug} placeholder="jane-doe" />
              <Field label="Role / title" value={d.role} onChange={(v) => set({ role: v })} />
              <Field label="Profile photo URL" value={d.profileImage} onChange={(v) => set({ profileImage: v })} placeholder="https://… (leave empty for default)" />
              <div className="md:col-span-2">
                <Field area label="Short introduction" value={d.shortIntroduction} onChange={(v) => set({ shortIntroduction: v })} />
              </div>
              <div className="md:col-span-2">
                <Field area label="About" value={d.about} onChange={(v) => set({ about: v })} />
              </div>
            </div>
          )}

          {tab === "Links" && (
            <ListEditor label="Link" items={d.contactLinks} onChange={(v) => set({ contactLinks: v })}
              blank={{ label: "LinkedIn", href: "", kind: "linkedin" as const }}
              render={(l, s) => (<>
                <Field label="Label" value={l.label} onChange={(v) => s({ label: v })} />
                <Field label="URL" value={l.href} onChange={(v) => s({ href: v })} placeholder="https:// or mailto:" />
                <label className="block md:col-span-2">
                  <span className="label-mono mb-1.5 block text-xs text-graphite uppercase tracking-wider">Icon</span>
                  <select className={inputCls} value={l.kind} onChange={(e) => s({ kind: e.target.value as typeof l.kind })}>
                    <option value="linkedin">LinkedIn</option><option value="github">GitHub</option><option value="email">Email</option><option value="portfolio">Website</option>
                  </select>
                </label>
              </>)} />
          )}

          {tab === "Skills" && (
            <ListEditor label="Category" items={d.skills} onChange={(v) => set({ skills: v })} blank={{ name: "", items: [] }}
              render={(c, s) => (<>
                <Field label="Category name" value={c.name} onChange={(v) => s({ name: v })} placeholder="e.g. Frontend, Tools, Backend" />
                <Field label="Skills (comma separated)" value={c.items.join(", ")} onChange={(v) => s({ items: toList(v) })} placeholder="React, TypeScript, CSS" />
              </>)} />
          )}

          {tab === "Projects" && (
            <ListEditor label="Project" items={d.projects} onChange={(v) => set({ projects: v })}
              blank={{ name: "", category: "", description: "", role: "", technologies: [], features: [], image: "", shortVideo: "", detailedVideo: "", projectLink: "" }}
              render={(p, s) => (<>
                <Field label="Name" value={p.name} onChange={(v) => s({ name: v })} />
                <Field label="Category" value={p.category} onChange={(v) => s({ category: v })} />
                <div className="md:col-span-2"><Field area label="Description" value={p.description} onChange={(v) => s({ description: v })} /></div>
                <Field label="Your role" value={p.role || ""} onChange={(v) => s({ role: v })} />
                <Field label="Technologies (comma separated)" value={p.technologies.join(", ")} onChange={(v) => s({ technologies: toList(v) })} />
                <div className="md:col-span-2"><Field area label="Key features (one per line)" value={p.features.join("\n")} onChange={(v) => s({ features: toList(v, "\n") })} /></div>
                <Field label="Screenshot URL" value={p.image} onChange={(v) => s({ image: v })} placeholder="https://…" />
                <Field label="Project link" value={p.projectLink} onChange={(v) => s({ projectLink: v })} placeholder="https://github.com/..." />
                <Field label="Short video URL (under 4 min)" value={p.shortVideo ?? ""} onChange={(v) => s({ shortVideo: v })} placeholder="https://youtube.com/..." />
                <Field label="Detailed video URL" value={p.detailedVideo ?? ""} onChange={(v) => s({ detailedVideo: v })} placeholder="https://youtube.com/..." />
              </>)} />
          )}

          {tab === "Education" && (
            <ListEditor label="Entry" items={d.education} onChange={(v) => set({ education: v })} blank={{ degree: "", institution: "", years: "", details: "" }}
              render={(e, s) => (<>
                <Field label="Degree / course" value={e.degree} onChange={(v) => s({ degree: v })} placeholder="B.S. Computer Science" />
                <Field label="Institution" value={e.institution} onChange={(v) => s({ institution: v })} placeholder="University Name" />
                <Field label="Years" value={e.years} onChange={(v) => s({ years: v })} placeholder="2022 – 2026" />
                <Field label="Details" value={e.details} onChange={(v) => s({ details: v })} placeholder="Minor, GPA, or honors" />
              </>)} />
          )}

          {tab === "Experience" && (
            <ListEditor label="Role" items={d.experience} onChange={(v) => set({ experience: v })}
              blank={{ organization: "", role: "", duration: "", description: "", responsibilities: [] }}
              render={(e, s) => (<>
                <Field label="Organization" value={e.organization} onChange={(v) => s({ organization: v })} />
                <Field label="Role" value={e.role} onChange={(v) => s({ role: v })} />
                <Field label="Duration" value={e.duration} onChange={(v) => s({ duration: v })} placeholder="June 2024 – Present" />
                <Field label="Summary" value={e.description} onChange={(v) => s({ description: v })} />
                <div className="md:col-span-2"><Field area label="Responsibilities (one per line)" value={e.responsibilities.join("\n")} onChange={(v) => s({ responsibilities: toList(v, "\n") })} /></div>
              </>)} />
          )}

          {tab === "Achievements" && (
            <ListEditor label="Achievement" items={d.achievements} onChange={(v) => set({ achievements: v })} blank={{ title: "", organization: "", year: "", description: "" }}
              render={(a, s) => (<>
                <Field label="Title" value={a.title} onChange={(v) => s({ title: v })} />
                <Field label="Organization" value={a.organization} onChange={(v) => s({ organization: v })} />
                <Field label="Year" value={a.year} onChange={(v) => s({ year: v })} placeholder="2025" />
                <Field label="Short context" value={a.description} onChange={(v) => s({ description: v })} />
              </>)} />
          )}

          {tab === "Learning" && (
            <div className="space-y-4">
              <Field label="Currently exploring (comma separated)" value={d.learningInterests.join(", ")} onChange={(v) => set({ learningInterests: toList(v) })} placeholder="Distributed Systems, WebGPU, AI Agents" />
            </div>
          )}

          {tab === "Resume" && (
            <div className="grid gap-4 sm:gap-5 grid-cols-1 md:grid-cols-2">
              <Field label="View resume URL" value={d.resume.url} onChange={(v) => set({ resume: { ...d.resume, url: v } })} placeholder="https://..." />
              <Field label="Download resume URL" value={d.resume.downloadUrl} onChange={(v) => set({ resume: { ...d.resume, downloadUrl: v } })} placeholder="https://..." />
            </div>
          )}

          {/* Mobile Delete Option */}
          <div className="mt-10 border-t border-border pt-6 lg:hidden">
            <button
              onClick={remove}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-destructive/30 px-4 py-3 text-xs font-display uppercase tracking-wider text-destructive hover:bg-destructive/10 transition-colors"
            >
              <Trash2 className="h-4 w-4" /> Delete profile
            </button>
          </div>
        </section>
      </div>

      {/* Mobile Sticky Floating Save Bar */}
      <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-border bg-obsidian/95 px-4 py-3 backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-md items-center justify-between gap-3">
          <span className="label-mono text-xs text-dust truncate max-w-[140px]">
            {status || tab}
          </span>
          <div className="flex items-center gap-2">
            <Link
              to="/p/$slug"
              params={{ slug: row.slug }}
              target="_blank"
              className="inline-flex items-center gap-1 rounded-md border border-snow/30 px-3 py-2 font-display text-xs uppercase text-snow hover:border-orange hover:text-orange"
            >
              <Eye className="h-3.5 w-3.5" /> Preview
            </Link>
            <button
              onClick={save}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-md bg-orange px-4 py-2 font-display text-xs uppercase tracking-wider text-azure hover:bg-snow disabled:opacity-50"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              <span>{saving ? "Saving…" : "Save"}</span>
            </button>
          </div>
        </div>
      </div>
    </Shell>
  );
}

function Shell({ children, actions }: { children: ReactNode; actions?: ReactNode }) {
  return (
    <div className="min-h-screen bg-snow text-obsidian selection:bg-orange selection:text-azure">
      <header className="sticky top-0 z-40 bg-obsidian shadow-sm">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2 font-display text-xs sm:text-sm text-snow/80 hover:text-orange transition-colors">
            <ArrowLeft className="h-4 w-4 shrink-0" />
            <span className="hidden xs:inline sm:inline">All profiles</span>
          </Link>
          <span className="label-mono hidden md:block text-dust text-xs">
            Edit <span className="text-orange">/</span> Dashboard
          </span>
          <div className="flex items-center">{actions}</div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">{children}</main>
    </div>
  );
}

