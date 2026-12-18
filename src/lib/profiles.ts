import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { StudentData } from "@/data/student";

export type ProfileRow = { id: string; slug: string; data: Partial<StudentData>; updated_at: string };

export const profilesQuery = () =>
  queryOptions({
    queryKey: ["profiles"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("student_profiles")
        .select("id, slug, data, updated_at")
        .order("created_at", { ascending: true });
      if (error) throw error;
      return (data ?? []) as unknown as ProfileRow[];
    },
  });

export const profileBySlugQuery = (slug: string) =>
  queryOptions({
    queryKey: ["profile", "slug", slug],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("student_profiles").select("id, slug, data, updated_at").eq("slug", slug).maybeSingle();
      if (error) throw error;
      return data as unknown as ProfileRow | null;
    },
  });

export const profileByIdQuery = (id: string) =>
  queryOptions({
    queryKey: ["profile", "id", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("student_profiles").select("id, slug, data, updated_at").eq("id", id).maybeSingle();
      if (error) throw error;
      return data as unknown as ProfileRow | null;
    },
  });

export const slugify = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "student";
