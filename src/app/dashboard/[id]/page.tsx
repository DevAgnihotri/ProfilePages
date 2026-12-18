import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { sampleStaff, sampleStudent, withDefaults } from "@/data/student-data";
import ProfileEditorClient from "@/components/profile/editor-client";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ type?: string }>;
};

export default async function DashboardProfilePage({ params, searchParams }: Props) {
  const { id } = await params;
  const { type } = await searchParams;
  const supabase = await createClient();

  if (id === "new") {
    const isStaff = type === "staff";
    return (
      <ProfileEditorClient
        profileId="new"
        initialSlug={isStaff ? "new-staff" : "new-student"}
        initialData={isStaff ? sampleStaff : sampleStudent}
        isNew={true}
      />
    );
  }

  const { data: row } = await supabase
    .from("student_profiles")
    .select("id, slug, data")
    .eq("id", id)
    .maybeSingle();

  if (!row) {
    notFound();
  }

  const studentData = withDefaults(row.data as never);

  return (
    <ProfileEditorClient
      profileId={row.id}
      initialSlug={row.slug}
      initialData={studentData}
    />
  );
}
