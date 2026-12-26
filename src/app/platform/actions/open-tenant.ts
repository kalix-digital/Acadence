"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { ACTIVE_INSTITUTION_COOKIE } from "@/lib/auth/membership";
import { cookieDomain } from "@/lib/site-url";
import { requirePlatformAdmin } from "@/lib/auth/require";
import { createClient } from "@/lib/supabase/server";

/**
 * Lets platform staff work inside a tenant. The institution id is verified by
 * reading it back (RLS allows platform actors to read every institution); the
 * database remains the boundary for every row, so the cookie cannot widen
 * anything on its own.
 */
export async function openTenantAction(formData: FormData) {
  await requirePlatformAdmin();
  const institutionId = String(formData.get("institutionId") ?? "");

  if (!institutionId) redirect("/platform/institutions?error=Choose%20an%20institution.");

  const supabase = await createClient();
  const { data } = await supabase
    .from("institutions")
    .select("id")
    .eq("id", institutionId)
    .maybeSingle();

  if (!data) redirect("/platform/institutions?error=That%20institution%20no%20longer%20exists.");

  const headerStore = await headers();
  const domain = cookieDomain(headerStore.get("host") ?? "");
  const cookieStore = await cookies();
  cookieStore.delete(ACTIVE_INSTITUTION_COOKIE);
  cookieStore.set(ACTIVE_INSTITUTION_COOKIE, institutionId, {
    path: "/",
    ...(domain ? { domain } : {}),
    httpOnly: true,
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 30,
  });

  redirect("/institution");
}
