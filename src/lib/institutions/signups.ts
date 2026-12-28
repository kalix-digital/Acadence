import { isSupabaseConfigured } from "@/config/env";
import { createAdminClient } from "@/lib/supabase/admin";

/** Institutions a prospective lecturer or student may join. */
export async function activeInstitutionOptions() {
  if (!isSupabaseConfigured) return [];
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("institutions")
    .select("id, name, slug, logo_url")
    .eq("status", "active")
    .order("name");
  if (error) {
    console.error("[signup] could not list institutions", error.message);
    return [];
  }
  return ((data ?? []) as { id: string; name: string; slug: string; logo_url: string | null }[]).map(
    ({ id, name, slug, logo_url }) => ({ id, name, slug, logoUrl: logo_url }),
  );
}

/** Resolve an active institution by its slug (for institution-scoped sign-up). */
export async function activeInstitutionBySlug(slug: string) {
  if (!isSupabaseConfigured || !slug) return null;
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("institutions")
    .select("id, name, slug, status")
    .eq("slug", slug)
    .maybeSingle();
  if (error || !data || data.status !== "active") return null;
  return { id: data.id as string, name: data.name as string, slug: data.slug as string };
}
