"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  ACTIVE_INSTITUTION_COOKIE,
  getAuthContext,
} from "@/lib/auth/membership";
import { createClient } from "@/lib/supabase/server";
import { cookieDomain, tenantHost } from "@/lib/site-url";

/**
 * Sets the active tenant for a multi-institution user. The requested id is
 * checked against the caller's active memberships before the cookie is written,
 * so the cookie can never widen access — RLS still decides every row.
 */
export async function switchInstitutionAction(formData: FormData) {
  const institutionId = String(formData.get("institutionId") ?? "");
  const context = await getAuthContext();

  if (!context) redirect("/sign-in");

  const allowed = context.memberships.some(
    (membership) => membership.institutionId === institutionId,
  );
  if (!allowed) redirect("/no-access?reason=forbidden");

  const headerStore = await headers();
  const host = headerStore.get("host") ?? "localhost:3000";
  const protocol = headerStore.get("x-forwarded-proto") ?? "http";
  const domain = cookieDomain(host);
  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_INSTITUTION_COOKIE, institutionId, {
    path: "/",
    ...(domain ? { domain } : {}),
    httpOnly: true,
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 30,
  });

  const supabase = await createClient();
  const { data: institution } = await supabase
    .from("institutions")
    .select("slug")
    .eq("id", institutionId)
    .maybeSingle();

  const targetHost = institution?.slug
    ? tenantHost(institution.slug, host)
    : null;
  redirect(targetHost ? `${protocol}://${targetHost}/institution` : "/institution");
}
