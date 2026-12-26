"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireCapability } from "@/lib/auth/require";
import { createClient } from "@/lib/supabase/server";
import { sendSignupDecisionEmail } from "@/lib/email/resend";
import { requestOrigin } from "@/lib/site-url";
import type { SignupRequestRow } from "@/types/database";

function destination(params: Record<string, string>) {
  return `/institution/claims?${new URLSearchParams(params).toString()}`;
}

async function institutionName(supabase: Awaited<ReturnType<typeof createClient>>, id: string | null) {
  if (!id) return null;
  const { data } = await supabase.from("institutions").select("name").eq("id", id).single();
  return (data as { name?: string } | null)?.name ?? null;
}

export async function approveClaimAction(formData: FormData) {
  await requireCapability("manage_signups");
  const requestId = String(formData.get("requestId") ?? "");
  const note = String(formData.get("note") ?? "").trim();

  if (!requestId) redirect(destination({ error: "Choose a claim to approve." }));

  const supabase = await createClient();

  const { data: before } = await supabase
    .from("signup_requests")
    .select("*")
    .eq("id", requestId)
    .single();
  const request = (before ?? null) as SignupRequestRow | null;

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

  if (request?.email) {
    const name = await institutionName(supabase, request.institution_id);
    const origin = await requestOrigin();
    await sendSignupDecisionEmail({
      to: request.email,
      decision: "approved",
      applicantName: request.full_name,
      kind: request.kind,
      institutionName: name,
      signInUrl: `${origin}/sign-in`,
    });
  }

  redirect(destination({ approved: "1" }));
}

export async function rejectClaimAction(formData: FormData) {
  await requireCapability("manage_signups");
  const requestId = String(formData.get("requestId") ?? "");
  const note = String(formData.get("note") ?? "").trim();

  if (!requestId) redirect(destination({ error: "Choose a claim to reject." }));

  const supabase = await createClient();

  const { data: before } = await supabase
    .from("signup_requests")
    .select("*")
    .eq("id", requestId)
    .single();
  const request = (before ?? null) as SignupRequestRow | null;

  const { error } = await supabase.rpc("reject_signup_request", {
    p_request: requestId,
    p_note: note || null,
  });

  revalidatePath("/institution/claims");

  if (error) {
    redirect(destination({ error: error.message }));
  }

  if (request?.email) {
    const name = await institutionName(supabase, request.institution_id);
    await sendSignupDecisionEmail({
      to: request.email,
      decision: "rejected",
      applicantName: request.full_name,
      kind: request.kind,
      institutionName: name,
      reviewNote: note || null,
    });
  }

  redirect(destination({ rejected: "1" }));
}
