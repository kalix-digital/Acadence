"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { landingPathFor } from "@/lib/auth/capabilities";
import type { FormState } from "@/lib/forms";
import { createClient } from "@/lib/supabase/server";
import type { InvitationPreview } from "@/types/database";

const ERROR_MESSAGES: Record<string, string> = {
  "42501":
    "This invitation was issued to a different email address. Sign out and sign in with the invited address.",
  "23505": "This invitation has already been used, declined, revoked or expired.",
  P0002: "This invitation link is not valid.",
  "28000": "Sign in to accept this invitation.",
  P0003:
    "This institution already has 3 institution admins. Ask an administrator to free a place first.",
};

function messageFor(code: string | undefined, fallback: string) {
  return ERROR_MESSAGES[code ?? ""] ?? fallback;
}

function firstPreview(rows: unknown): InvitationPreview | null {
  return ((rows as InvitationPreview[] | null)?.[0] ?? null) as InvitationPreview | null;
}

export async function respondInvitationAction(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const token = String(formData.get("token") ?? "");
  const decision = String(formData.get("decision") ?? "accept");
  if (!token) return { status: "error", message: "The invitation link is incomplete." };

  const supabase = await createClient();

  if (decision === "reject") {
    const { error } = await supabase.rpc("decline_invitation_token", { p_token: token });
    if (error) {
      console.error("[invite] decline failed", error.code, error.message);
      return {
        status: "error",
        message: messageFor(
          error.code,
          "The invitation could not be declined. Ask your administrator for a new one.",
        ),
      };
    }
    revalidatePath("/", "layout");
    redirect(`/invite/${token}`);
  }

  const { data: previewRows, error: previewError } = await supabase.rpc("invitation_preview", {
    p_token: token,
  });
  if (previewError) {
    return { status: "error", message: "The invitation could not be loaded. Try again." };
  }
  const invitation = firstPreview(previewRows);
  if (!invitation || invitation.state !== "pending") {
    return {
      status: "error",
      message: "This invitation has already been used, declined, revoked or expired.",
    };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    if (user.email?.toLowerCase() !== invitation.email.toLowerCase()) {
      return {
        status: "error",
        message:
          "This invitation was issued to a different email address. Sign out and sign in with the invited address.",
      };
    }

    const { error } = await supabase.rpc("accept_invitation_token", { p_token: token });
    if (error) {
      console.error("[invite] acceptance failed", error.code, error.message);
      return {
        status: "error",
        message: messageFor(
          error.code,
          "The invitation could not be accepted. Ask your administrator for a new one.",
        ),
      };
    }

    revalidatePath("/", "layout");
    redirect(landingPathFor(invitation.role));
  }

  // No signed-in user yet. Record that they accepted, then send them to sign in
  // (existing account) or to sign up as staff or student (new account).
  const { error: claimError } = await supabase.rpc("claim_invitation_token", { p_token: token });
  if (claimError) {
    console.error("[invite] claim failed", claimError.code, claimError.message);
    return {
      status: "error",
      message: messageFor(
        claimError.code,
        "The invitation could not be accepted. Ask your administrator for a new one.",
      ),
    };
  }

  if (invitation.has_account) {
    const query = new URLSearchParams({
      next: `/invite/${token}`,
      email: invitation.email,
    });
    redirect(`/sign-in?${query.toString()}`);
  }

  const kind = invitation.role === "student" ? "student" : "staff";
  const query = new URLSearchParams({
    invite: token,
    institution: invitation.institution_slug,
    email: invitation.email,
  });
  if (kind === "staff") {
    query.set("staffType", invitation.role === "lecturer" ? "teaching" : "non_teaching");
  }
  redirect(`/sign-up/${kind}?${query.toString()}`);
}

/** Used after sign-in or email confirmation for an invitation already accepted. */
export async function acceptInvitationAction(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const token = String(formData.get("token") ?? "");
  if (!token) return { status: "error", message: "The invitation link is incomplete." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { status: "error", message: "Sign in to accept this invitation." };
  }

  const { data: previewRows } = await supabase.rpc("invitation_preview", { p_token: token });
  const invitation = firstPreview(previewRows);
  if (!invitation || invitation.state !== "pending") {
    return {
      status: "error",
      message: "This invitation has already been used, declined, revoked or expired.",
    };
  }

  const { error } = await supabase.rpc("accept_invitation_token", { p_token: token });
  if (error) {
    console.error("[invite] acceptance failed", error.code, error.message);
    return {
      status: "error",
      message: messageFor(
        error.code,
        "The invitation could not be accepted. Ask your administrator for a new one.",
      ),
    };
  }

  revalidatePath("/", "layout");
  redirect(landingPathFor(invitation.role));
}
