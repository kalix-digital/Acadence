import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import type { User } from "@supabase/supabase-js";
import { isSupabaseConfigured, supabaseEnv } from "@/config/env";
import { cookieDomain } from "@/lib/site-url";

/**
 * Refreshes the Supabase session cookie on every matched request and returns
 * the revalidated user. Never trusts a cookie's contents without asking Auth.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

export async function updateSession(request: NextRequest): Promise<{
  response: NextResponse;
  user: User | null;
  supabase: SupabaseClient | null;
}> {
  const host = request.headers.get("host") ?? "";
  const domain = cookieDomain(host);

  let response = NextResponse.next({ request });

  if (!isSupabaseConfigured) {
    return { response, user: null, supabase: null };
  }

  try {
    const supabase = createServerClient(
      supabaseEnv.url!,
      supabaseEnv.anonKey!,
      {
        ...(domain ? { cookieOptions: { domain } } : {}),
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value }) =>
              request.cookies.set(name, value),
            );
            response = NextResponse.next({ request });
            cookiesToSet.forEach(({ name, value, options }) =>
              response.cookies.set(name, value, {
                ...options,
                ...(domain ? { domain } : {}),
              }),
            );
          },
        },
      },
    );

    const {
      data: { user },
    } = await supabase.auth.getUser();

    return { response, user, supabase };
  } catch (error) {
    console.error("[auth] session refresh failed", error);
    return { response, user: null, supabase: null };
  }
}
