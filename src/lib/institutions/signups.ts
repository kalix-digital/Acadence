import { isSupabaseConfigured } from "@/config/env";
import { createClient } from "@/lib/supabase/server";

/** Institutions a prospective lecturer or student may join. */
export async function activeInstitutionOptions() {
  if (!isSupabaseConfigured) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_active_institutions");
  if (error) {
    console.error("[signup] could not list institutions", error.message);
    return [];
  }
  return ((data ?? []) as { id: string; name: string; slug: string }[]).map(
    ({ id, name }) => ({ id, name }),
  );
}
