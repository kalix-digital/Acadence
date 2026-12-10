"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireCapability } from "@/lib/auth/require";
import { createClient } from "@/lib/supabase/server";

function destination(params: Record<string, string>) {
  return `/platform/signups?${new URLSearchParams(params).toString()}`;
}

export async function approveSignupAction(formData: FormData) {
  const context = await requireCapability("manage_signups");
  const requestId = String(formData.get("requestId") ?? "");
  const note = String(formData.get("note") ?? "").trim();

  if (!requestId) redirect(destination({ error: "Choose a request to approve." }));

  const supabase = await createClient();
  const { error } = await supabase.rpc("approve_signup_request", {
    p_request: requestId,
    p_note: note || null,
  });

  revalidatePath("/platform/signups");
  revalidatePath("/platform");

  if (error) {
    redirect(destination({ error: error.message }));
  }

  revalidatePath("/institution/claims");
  redirect(
    destination({
      approved: context.role === "super_admin" ? "request" : "claim",
    }),
  );
}

export async function rejectSignupAction(formData: FormData) {
  await requireCapability("manage_signups");
  const requestId = String(formData.get("requestId") ?? "");
  const note = String(formData.get("note") ?? "").trim();

  if (!requestId) redirect(destination({ error: "Choose a request to reject." }));

  const supabase = await createClient();
  const { error } = await supabase.rpc("reject_signup_request", {
    p_request: requestId,
    p_note: note || null,
  });

  revalidatePath("/platform/signups");

  if (error) {
    redirect(destination({ error: error.message }));
  }

  redirect(destination({ rejected: "1" }));
}
