import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function DashboardIndexPage() {
  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("student_profiles")
    .select("id")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (profile) {
    redirect(`/dashboard/${profile.id}`);
  } else {
    redirect("/dashboard/new");
  }
}
