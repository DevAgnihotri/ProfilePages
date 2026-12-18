import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { profileBySlugQuery } from "@/lib/profiles";
import { StudentContext } from "@/data/student-context";
import { withDefaults } from "@/data/student-data";
import {
  Navbar, HeroSection, AboutSection, SkillsSection, ProjectsSection, EducationSection,
  ExperienceSection, AchievementsSection, LearningSection, ResumeCTA, ContactSection, Footer,
} from "@/components/profile/sections";

export const Route = createFileRoute("/p/$slug")({
  loader: async ({ context, params }) => {
    const row = await context.queryClient.ensureQueryData(profileBySlugQuery(params.slug));
    if (!row) throw notFound();
    return { name: (row.data.name as string) ?? "Student", intro: (row.data.shortIntroduction as string) ?? "" };
  },
  head: ({ loaderData }) => {
    if (!loaderData) return { meta: [{ title: "Profile not found" }, { name: "robots", content: "noindex" }] };
    const title = `${loaderData.name} — Student Profile`;
    return {
      meta: [
        { title }, { name: "description", content: loaderData.intro.slice(0, 160) },
        { property: "og:title", content: title }, { property: "og:description", content: loaderData.intro.slice(0, 160) },
        { property: "og:type", content: "profile" }, { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  notFoundComponent: () => (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-snow">
      <h1 className="text-display-md text-obsidian">Profile not found</h1>
      <Link to="/" className="text-orange underline">Back to all profiles</Link>
    </div>
  ),
  errorComponent: ({ error }) => <div className="p-10 text-graphite">Couldn't load profile: {(error as Error).message}</div>,
  component: ProfilePage,
});

function ProfilePage() {
  const { slug } = Route.useParams();
  const { data } = useSuspenseQuery(profileBySlugQuery(slug));
  const student = withDefaults(data!.data);
  return (
    <StudentContext.Provider value={student}>
      <Navbar />
      <main>
        <HeroSection /><AboutSection /><SkillsSection /><ProjectsSection /><EducationSection />
        <ExperienceSection /><AchievementsSection /><LearningSection /><ResumeCTA /><ContactSection />
      </main>
      <Footer />
    </StudentContext.Provider>
  );
}
