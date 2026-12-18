"use server";

import { createClient as createServerClient } from "@/lib/supabase/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { revalidatePath } from "next/cache";

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || "";
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  if (!serviceKey) return null;
  return createSupabaseClient<Database>(url, serviceKey);
}

export async function uploadMediaFile(formData: FormData) {
  try {
    const file = formData.get("file") as File;
    const bucket = (formData.get("bucket") as string) || "portfolio-assets";

    if (!file) {
      return { success: false, error: "No file provided" };
    }

    const adminClient = getAdminClient();
    const supabase = await createServerClient();
    const clientToUse = adminClient || supabase;

    // Ensure bucket exists (if using admin client)
    if (adminClient) {
      const { data: buckets } = await adminClient.storage.listBuckets();
      const bucketExists = buckets?.some((b) => b.name === bucket);
      if (!bucketExists) {
        await adminClient.storage.createBucket(bucket, {
          public: true,
          fileSizeLimit: 10485760, // 10MB
        });
      }
    }

    // Generate unique safe file name
    const ext = file.name.split(".").pop() || "bin";
    const cleanBase = file.name.replace(/\.[^/.]+$/, "").replace(/[^a-zA-Z0-9_-]/g, "_");
    const filePath = `${Date.now()}_${cleanBase}.${ext}`;

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const { error: uploadError } = await clientToUse.storage
      .from(bucket)
      .upload(filePath, buffer, {
        contentType: file.type || "application/octet-stream",
        upsert: true,
      });

    if (uploadError) {
      return { success: false, error: uploadError.message };
    }

    const { data: urlData } = clientToUse.storage.from(bucket).getPublicUrl(filePath);

    return {
      success: true,
      url: urlData.publicUrl,
      fileName: file.name,
    };
  } catch (err: any) {
    return { success: false, error: err.message || "Upload failed" };
  }
}

export async function saveStudentProfile(payload: {
  id?: string;
  slug: string;
  data: any;
}) {
  const supabase = await createServerClient();
  const adminClient = getAdminClient();

  const isNew = !payload.id || payload.id === "new";
  let data: any = null;

  // If adminClient is available, write directly in a single fast network call
  if (adminClient) {
    const { data: savedData, error: saveErr } = isNew
      ? await adminClient
          .from("student_profiles")
          .insert({
            slug: payload.slug,
            data: payload.data,
          })
          .select("id")
          .single()
      : await adminClient
          .from("student_profiles")
          .update({
            slug: payload.slug,
            data: payload.data,
            updated_at: new Date().toISOString(),
          })
          .eq("id", payload.id!)
          .select("id")
          .single();

    if (saveErr) {
      return { success: false, error: saveErr.message };
    }
    data = savedData;
  } else {
    // Fallback to standard server client
    const res = isNew
      ? await supabase
          .from("student_profiles")
          .insert({
            slug: payload.slug,
            data: payload.data,
          })
          .select("id")
          .single()
      : await supabase
          .from("student_profiles")
          .update({
            slug: payload.slug,
            data: payload.data,
            updated_at: new Date().toISOString(),
          })
          .eq("id", payload.id!)
          .select("id")
          .single();

    if (res.error) {
      return { success: false, error: res.error.message };
    }
    data = res.data;
  }

  revalidatePath("/");
  revalidatePath(`/p/${payload.slug}`);
  if (data?.id) {
    revalidatePath(`/dashboard/${data.id}`);
  }

  return { success: true, id: data?.id };
}

export async function deleteStudentProfile(id: string) {
  const supabase = await createServerClient();
  const adminClient = getAdminClient();

  let { error } = await supabase.from("student_profiles").delete().eq("id", id);

  if (error && adminClient) {
    const adminRes = await adminClient.from("student_profiles").delete().eq("id", id);
    error = adminRes.error;
  }

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/");
  return { success: true };
}
