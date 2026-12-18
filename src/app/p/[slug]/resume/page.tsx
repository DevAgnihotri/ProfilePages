import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { withDefaults } from "@/data/student-data";
import { ResumeView } from "@/components/profile/resume-view";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ print?: string }>;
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
    return { title: "Resume Not Found", robots: "noindex" };
  }

  const student = withDefaults(row.data as never);
  return {
    title: `${student.name} — Resume`,
    description: student.shortIntroduction || `${student.name} — ${student.role}`,
  };
}

export default async function PublicResumePage({ params, searchParams }: Props) {
  const { slug } = await params;
  const { print } = await searchParams;
  const supabase = await createClient();

  const { data: row } = await supabase
    .from("student_profiles")
    .select("slug, data")
    .eq("slug", slug)
    .maybeSingle();

  if (!row) {
    notFound();
  }

  const student = withDefaults(row.data as never);

  return (
    <ResumeView
      student={student}
      slug={row.slug}
      autoPrint={print === "1"}
    />
  );
}
