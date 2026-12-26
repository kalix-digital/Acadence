import { createBrowserClient } from "@supabase/ssr";
import { env } from "@/config/env";
import { cookieDomain } from "@/lib/site-url";

/** Browser Supabase client. */
export function createClient() {
  const domain =
    typeof window !== "undefined"
      ? cookieDomain(window.location.host)
      : undefined;

  return createBrowserClient(env.supabaseUrl, env.supabaseAnonKey, {
    ...(domain ? { cookieOptions: { domain } } : {}),
  });
}
