import Link from "next/link";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { withDefaults } from "@/data/student-data";
import { Container } from "@/components/profile/primitives";
import { HeaderAuth, CreateProfileButton } from "@/components/profile/header-auth";
import { CardActions } from "@/components/profile/card-actions";

export const revalidate = 0;

export default async function StaffDirectoryPage() {
  const supabase = await createClient();

  const [{ data: profiles }, { data: { user } }] = await Promise.all([
    supabase
      .from("student_profiles")
      .select("id, slug, data, created_at, updated_at")
      .order("created_at", { ascending: false }),
    supabase.auth.getUser(),
  ]);

  let isAdmin = false;
  if (user) {
    const { data: roleData } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("role", "admin")
      .maybeSingle();
    isAdmin = !!roleData;
  }

  const staffRows = (profiles || []).filter(
    (r) => withDefaults(r.data as never).profileType === "staff"
  );

  return (
    <div className="min-h-screen bg-snow text-foreground">
      <header className="bg-obsidian text-snow">
        <Container className="flex h-16 items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-2 label-mono text-dust hover:text-orange transition-colors"
          >
            <ArrowLeft className="h-4 w-4" /> Student profiles
          </Link>
          <HeaderAuth />
        </Container>

        <Container className="pb-16 pt-14 md:pb-24 md:pt-20">
          <p className="label-mono mb-6 text-dust">
            <span className="text-orange">●</span>&nbsp; Staff Directory
          </p>
          <div className="flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
            <h1 className="text-display-lg text-snow">
              Staff profiles<span className="text-orange">.</span>
            </h1>
            <CreateProfileButton />
          </div>
        </Container>
      </header>

      <main>
        <Container className="py-16 md:py-24">
          {staffRows.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border p-12 text-center">
              <p className="text-graphite">No staff profiles found.</p>
              <Link
                href="/dashboard/new?type=staff"
                className="mt-4 inline-flex items-center gap-2 text-sm text-orange hover:underline font-medium"
              >
                Create your first staff profile <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
          ) : (
            <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {staffRows.map((r, i) => {
                const s = withDefaults(r.data as never);
                return (
                  <li
                    key={r.id}
                    className="group flex flex-col overflow-hidden rounded-md border border-border bg-card transition-colors hover:border-orange"
                  >
                    <div className="relative aspect-[4/3] overflow-hidden bg-obsidian">
                      {s.profileImage ? (
                        <img
                          src={s.profileImage}
                          alt={`Portrait of ${s.name}`}
                          loading="lazy"
                          className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-dust">
                          No portrait
                        </div>
                      )}
                      <span className="label-mono absolute left-4 top-4 rounded-sm bg-azure/85 px-2 py-1 text-snow">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                    </div>

                    <div className="flex flex-1 flex-col p-6">
                      <h2 className="font-display text-2xl font-medium text-obsidian">{s.name}</h2>
                      <p className="mt-1 text-sm text-graphite">{s.role}</p>

                      <CardActions
                        slug={r.slug}
                        profileId={r.id}
                        serverIsAdmin={isAdmin}
                      />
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
