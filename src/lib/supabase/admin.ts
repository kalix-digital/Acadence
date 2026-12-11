import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { env } from "@/config/env";

/**
 * Service-role client for work that runs without a user session, such as the
 * calendar feed route. It bypasses RLS, so never pass its results straight to
 * the browser: the caller must already have proved who the rows are for.
 */
export function createAdminClient() {
  return createSupabaseClient(env.supabaseUrl, env.serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
