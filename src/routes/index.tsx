import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowUpRight, Eye, LogIn, LogOut, Pencil, Plus } from "lucide-react";
import { profilesQuery, slugify } from "@/lib/profiles";
import { sampleStudent, withDefaults } from "@/data/student";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { Container } from "@/components/profile/primitives";
import { clearLocalUser } from "@/lib/auth";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Student Profiles — Directory" },
      { name: "description", content: "Browse every student profile: projects, skills and experience. Preview or edit each one." },
      { property: "og:title", content: "Student Profiles — Directory" },
      { property: "og:description", content: "Browse every student profile in one place." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(profilesQuery()),
  errorComponent: ({ error }) => <div className="p-10 text-graphite">Couldn't load profiles: {(error as Error).message}</div>,
  component: Directory,
});

function Directory() {
  const { data: rows } = useSuspenseQuery(profilesQuery());
  const { user, isAdmin } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [creating, setCreating] = useState(false);
  const [err, setErr] = useState("");

  const createProfile = async () => {
    setCreating(true); setErr("");
    const slug = `${slugify("new student")}-${Math.random().toString(36).slice(2, 6)}`;
    const { data, error } = await supabase
      .from("student_profiles")
      .insert({ slug, data: { ...sampleStudent, profileImage: "", projects: [] } as never })
      .select("id").single();
    setCreating(false);
    if (error) return setErr(error.message);
    qc.invalidateQueries({ queryKey: ["profiles"] });
    navigate({ to: "/dashboard/$id", params: { id: data.id } });
  };

  const handleSignOut = async () => {
    clearLocalUser();
    await supabase.auth.signOut();
  };

  return (
    <div className="min-h-screen bg-snow">
      <header className="bg-obsidian text-snow">
        <Container className="flex h-16 items-center justify-between">
          <span className="label-mono text-dust">Profiles <span className="text-orange">/</span> 2026</span>
          {user ? (
            <button onClick={handleSignOut} className="flex items-center gap-2 font-display text-sm text-snow/80 hover:text-orange">
              <LogOut className="h-4 w-4" /> Sign out
            </button>
          ) : (
            <Link to="/auth" className="flex items-center gap-2 font-display text-sm text-snow/80 hover:text-orange">
              <LogIn className="h-4 w-4" /> Admin sign in
            </Link>
          )}
        </Container>
        <Container className="pb-16 pt-14 md:pb-24 md:pt-20">
          <p className="label-mono mb-6 text-dust"><span className="text-orange">●</span>&nbsp; Directory</p>
          <div className="flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
            <h1 className="text-display-lg">Student profiles<span className="text-orange">.</span></h1>
            {isAdmin && (
              <button onClick={createProfile} disabled={creating}
                className="inline-flex items-center gap-2 self-start rounded-md bg-orange px-6 py-3.5 font-display text-sm font-medium uppercase tracking-[0.08em] text-azure transition-colors hover:bg-snow disabled:opacity-50">
                <Plus className="h-4 w-4" /> {creating ? "Creating…" : "New profile"}
              </button>
            )}
          </div>
          {err && <p className="mt-4 text-sm text-orange">{err}</p>}
        </Container>
      </header>

      <main>
        <Container className="py-16 md:py-24">
          {rows.length === 0 ? (
            <p className="text-graphite">No profiles yet.</p>
          ) : (
            <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {rows.map((r, i) => {
                const s = withDefaults(r.data);
                return (
                  <li key={r.id} className="group flex flex-col overflow-hidden rounded-md border border-border bg-card transition-colors hover:border-orange">
                    <div className="relative aspect-[4/3] overflow-hidden bg-obsidian">
                      <img src={s.profileImage} alt={`Portrait of ${s.name}`} loading="lazy" className="h-full w-full object-cover object-top" />
                      <span className="label-mono absolute left-4 top-4 rounded-sm bg-azure/85 px-2 py-1 text-snow">{String(i + 1).padStart(2, "0")}</span>
                    </div>
                    <div className="flex flex-1 flex-col p-6">
                      <h2 className="font-display text-2xl font-medium text-obsidian">{s.name}</h2>
                      <p className="mt-1 text-sm text-graphite">{s.role}</p>
                      <p className="mt-4 line-clamp-2 text-sm text-graphite">{s.skills.flatMap((k) => k.items).slice(0, 5).join(" · ")}</p>
                      <div className="mt-6 flex gap-3 border-t border-border pt-5">
                        <Link to="/p/$slug" params={{ slug: r.slug }}
                          className="inline-flex flex-1 items-center justify-center gap-2 rounded-md bg-obsidian px-4 py-2.5 font-display text-xs uppercase tracking-[0.1em] text-snow transition-colors hover:bg-orange hover:text-azure">
                          <Eye className="h-4 w-4" /> Preview
                        </Link>
                        <Link to="/dashboard/$id" params={{ id: r.id }}
                          className="inline-flex flex-1 items-center justify-center gap-2 rounded-md border border-obsidian/30 px-4 py-2.5 font-display text-xs uppercase tracking-[0.1em] text-obsidian transition-colors hover:border-orange hover:text-orange">
                          <Pencil className="h-4 w-4" /> Edit
                        </Link>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Container>
      </main>
    </div>
  );
}
