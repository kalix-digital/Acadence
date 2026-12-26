import { createServerClient } from "@supabase/ssr";
import { cookies, headers } from "next/headers";
import { env } from "@/config/env";
import { cookieDomain } from "@/lib/site-url";

/** Server Supabase client bound to the request cookie store. */
export async function createClient() {
  const cookieStore = await cookies();
  const headerStore = await headers();
  const host = headerStore.get("host") ?? "";
  const domain = cookieDomain(host);

  return createServerClient(env.supabaseUrl, env.supabaseAnonKey, {
    ...(domain ? { cookieOptions: { domain } } : {}),
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, {
              ...options,
              ...(domain ? { domain } : {}),
            });
          });
        } catch {
          // Called from a Server Component: session refresh is handled by
          // middleware instead, so this is safe to ignore here.
        }
      },
    },
  });
}
