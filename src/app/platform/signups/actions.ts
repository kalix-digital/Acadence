"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireCapability } from "@/lib/auth/require";
import { createClient } from "@/lib/supabase/server";
import { sendSignupDecisionEmail } from "@/lib/email/resend";
import { requestOrigin } from "@/lib/site-url";
import type { SignupRequestRow } from "@/types/database";

function destination(params: Record<string, string>) {
  return `/platform/signups?${new URLSearchParams(params).toString()}`;
}

async function institutionName(
  supabase: Awaited<ReturnType<typeof createClient>>,
  id: string | null,
) {
  if (!id) return null;
  const { data } = await supabase.from("institutions").select("name").eq("id", id).single();
  return (data as { name?: string } | null)?.name ?? null;
}

export async function approveSignupAction(formData: FormData) {
  const context = await requireCapability("manage_signups");
  const requestId = String(formData.get("requestId") ?? "");
  const note = String(formData.get("note") ?? "").trim();

  if (!requestId) redirect(destination({ error: "Choose a request to approve." }));

  const supabase = await createClient();

  const { data: before } = await supabase
    .from("signup_requests")
    .select("*")
    .eq("id", requestId)
    .single();
  const requestBefore = (before ?? null) as SignupRequestRow | null;

  const { error } = await supabase.rpc("approve_signup_request", {
    p_request: requestId,
    p_note: note || null,
  });

  revalidatePath("/platform/signups");
  revalidatePath("/platform");

  if (error) {
    redirect(destination({ error: error.message }));
  }

  // Re-read to pick up the institution_id assigned on approval.
  const { data: after } = await supabase
    .from("signup_requests")
    .select("*")
    .eq("id", requestId)
    .single();
  const request = (after ?? requestBefore) as SignupRequestRow | null;

  if (request?.email) {
    const name = await institutionName(supabase, request.institution_id);
    const origin = await requestOrigin();
    await sendSignupDecisionEmail({
      to: request.email,
      decision: "approved",
      applicantName: request.full_name,
      kind: request.kind,
      institutionName: name ?? request.institution_name,
      signInUrl: `${origin}/sign-in`,
    });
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

  revalidatePath("/platform/signups");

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
      institutionName: name ?? request.institution_name,
      reviewNote: note || null,
    });
  }

  redirect(destination({ rejected: "1" }));
}
