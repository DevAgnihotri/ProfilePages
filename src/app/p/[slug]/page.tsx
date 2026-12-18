import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { withDefaults } from "@/data/student-data";
import { PublicProfileView } from "@/components/profile/public-profile-view";

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const supabase = await createClient();
  const { data: row } = await supabase
    .from("student_profiles")
    .select("data")
    .eq("slug", slug)
    .maybeSingle();

  if (!row) {
    return {
      title: "Profile Not Found",
      robots: "noindex",
    };
  }

  const student = withDefaults(row.data as never);
  const typeLabel = student.profileType === "staff" ? "Staff Profile" : "Student Profile";
  const title = `${student.name} — ${typeLabel}`;
  const description = (student.shortIntroduction || "").slice(0, 160);

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "profile",
      images: student.profileImage ? [student.profileImage] : [],
    },
  };
}

export default async function PublicProfilePage({ params }: Props) {
  const { slug } = await params;
  const supabase = await createClient();

  const { data: row } = await supabase
    .from("student_profiles")
    .select("id, slug, data")
    .eq("slug", slug)
    .maybeSingle();

  if (!row) {
    notFound();
  }

  const student = withDefaults(row.data as never);

  return (
    <div className="min-h-screen bg-snow text-foreground">
      <PublicProfileView student={student} slug={row.slug} />
    </div>
  );
}
