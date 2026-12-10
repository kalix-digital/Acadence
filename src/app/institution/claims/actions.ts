"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireCapability } from "@/lib/auth/require";
import { createClient } from "@/lib/supabase/server";

function destination(params: Record<string, string>) {
  return `/institution/claims?${new URLSearchParams(params).toString()}`;
}

export async function approveClaimAction(formData: FormData) {
  await requireCapability("manage_signups");
  const requestId = String(formData.get("requestId") ?? "");
  const note = String(formData.get("note") ?? "").trim();

  if (!requestId) redirect(destination({ error: "Choose a claim to approve." }));

  const supabase = await createClient();
  const { error } = await supabase.rpc("approve_signup_request", {
    p_request: requestId,
    p_note: note || null,
  });

  revalidatePath("/institution/claims");
  revalidatePath("/institution/members");
  revalidatePath("/institution/academics/students");
  revalidatePath("/institution/academics/lecturers");

  if (error) {
    redirect(destination({ error: error.message }));
  }

  redirect(destination({ approved: "1" }));
}

export async function rejectClaimAction(formData: FormData) {
  await requireCapability("manage_signups");
  const requestId = String(formData.get("requestId") ?? "");
  const note = String(formData.get("note") ?? "").trim();

  if (!requestId) redirect(destination({ error: "Choose a claim to reject." }));

  const supabase = await createClient();
  const { error } = await supabase.rpc("reject_signup_request", {
    p_request: requestId,
    p_note: note || null,
  });

  revalidatePath("/institution/claims");

  if (error) {
    redirect(destination({ error: error.message }));
  }

  redirect(destination({ rejected: "1" }));
}
