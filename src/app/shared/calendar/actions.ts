"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requestOrigin } from "@/lib/site-url";
import { createClient } from "@/lib/supabase/server";

/** Creates a new personal feed link and returns the raw token once. */
export async function createFeedAction(formData: FormData) {
  const semester = String(formData.get("semester") ?? "");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_calendar_feed");

  if (error || !data) {
    console.error("[calendar feed] create failed", error?.message ?? "no token");
    redirect(`/shared/calendar?error=create${semester ? `&semester=${semester}` : ""}`);
  }

  revalidatePath("/shared/calendar");
  const origin = await requestOrigin();
  const url = `${origin}/feeds/${data}`;
  redirect(
    `/shared/calendar?feed=${encodeURIComponent(url)}${semester ? `&semester=${semester}` : ""}`,
  );
}

export async function revokeFeedAction(formData: FormData) {
  const semester = String(formData.get("semester") ?? "");
  const supabase = await createClient();
  const { error } = await supabase.rpc("revoke_calendar_feed");

  if (error) {
    console.error("[calendar feed] revoke failed", error.message);
    redirect(`/shared/calendar?error=revoke${semester ? `&semester=${semester}` : ""}`);
  }

  revalidatePath("/shared/calendar");
  redirect(`/shared/calendar?revoked=1${semester ? `&semester=${semester}` : ""}`);
}
