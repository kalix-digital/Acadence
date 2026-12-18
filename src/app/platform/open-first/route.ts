import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ACTIVE_INSTITUTION_COOKIE } from "@/lib/auth/membership";
import { requirePlatformAdmin } from "@/lib/auth/require";
import { createClient } from "@/lib/supabase/server";

/**
 * Auto-opens the first available tenant for platform staff who have no open
 * tenant yet, so they land inside a tenant instead of on the platform page.
 */
export async function GET() {
  await requirePlatformAdmin();

  const supabase = await createClient();
  const { data } = await supabase
    .from("institutions")
    .select("id")
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (!data) redirect("/platform/institutions");

  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_INSTITUTION_COOKIE, data.id, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 30,
  });

  redirect("/institution");
}
