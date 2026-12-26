"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isSupabaseConfigured } from "@/config/env";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requestOrigin } from "@/lib/site-url";
import type { SignupKind } from "@/types/database";

export type SignUpState = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Record<string, string>;
};

const CONFIG_MESSAGE =
  "Supabase is not configured for this environment. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY, then restart the app.";

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{2,59}$/;
const IDENTIFIER_PATTERN = /^[A-Za-z0-9][A-Za-z0-9/._-]{1,29}$/;
const JAMB_PATTERN = /^[A-Za-z0-9][A-Za-z0-9/_-]{5,29}$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function text(formData: FormData, field: string) {
  return String(formData.get(field) ?? "").trim();
}

/**
 * Creates the auth account and carries the application payload in the user's
 * metadata. The database trigger turns that payload into a pending
 * signup_requests row, so the request survives email confirmation and can never
 * grant access on its own. A sign-up from an invitation carries the token
 * instead, and the invited role is assigned after the email is confirmed.
 */
export async function signUpAction(
  _previous: SignUpState,
  formData: FormData,
): Promise<SignUpState> {
  if (!isSupabaseConfigured) {
    return { status: "error", message: CONFIG_MESSAGE };
  }

  const kind = text(formData, "kind") as SignupKind;
  if (!["institution", "staff", "lecturer", "student"].includes(kind)) {
    return { status: "error", message: "Choose the kind of account you need." };
  }

  const email = text(formData, "email").toLowerCase();
  const password = String(formData.get("password") ?? "");
  const firstName = text(formData, "firstName");
  const lastName = text(formData, "lastName");
  const fullName = `${firstName} ${lastName}`.trim();
  const level = text(formData, "level");
  const programmeId = text(formData, "programmeId");
  const staffType = text(formData, "staffType");
  const inviteToken = text(formData, "inviteToken");
  const fieldErrors: Record<string, string> = {};

  if (!EMAIL_PATTERN.test(email)) {
    fieldErrors.email = "Enter a valid email address.";
  }
  if (password.length < 10) {
    fieldErrors.password = "Use at least 10 characters.";
  }
  if (firstName.length < 2) {
    fieldErrors.firstName = "Enter your first name.";
  }
  if (lastName.length < 2) {
    fieldErrors.lastName = "Enter your last name.";
  }

  const institutionId = text(formData, "institutionId");
  const identifierType = text(formData, "identifierType");
  let identifier = text(formData, "identifier").toUpperCase();
  let alternateIdentifier = text(formData, "alternateIdentifier").toUpperCase();
  const institutionName = text(formData, "institutionName");
  const institutionSlug = text(formData, "institutionSlug").toLowerCase();
  const institutionType = text(formData, "institutionType") || "university";
  const isStaff = kind === "staff" || kind === "lecturer";

  if (kind === "institution") {
    if (institutionName.length < 2 || institutionName.length > 160) {
      fieldErrors.institutionName = "Enter the institution's full name.";
    }
    if (institutionSlug && !SLUG_PATTERN.test(institutionSlug)) {
      fieldErrors.institutionSlug =
        "Use 3–60 lowercase letters, numbers or hyphens, starting with a letter or number.";
    }
  } else {
    if (!institutionId) {
      fieldErrors.institutionId = "Choose your institution.";
    }
    if (kind === "staff" && !["teaching", "non_teaching"].includes(staffType)) {
      fieldErrors.staffType = "Choose teaching staff or non-teaching staff.";
    }
    if (kind === "student") {
      if (identifierType === "matric") {
        if (!IDENTIFIER_PATTERN.test(identifier)) {
          fieldErrors.identifier = "Enter your matriculation number.";
        }
        alternateIdentifier = "";
      } else if (identifierType === "jamb") {
        if (!JAMB_PATTERN.test(alternateIdentifier)) {
          fieldErrors.alternateIdentifier = "Enter a valid JAMB registration number.";
        }
        identifier = "";
      } else {
        fieldErrors.identifierType = "Choose matric number or JAMB number.";
      }
    } else if (!IDENTIFIER_PATTERN.test(identifier)) {
      fieldErrors.identifier = "Enter your staff number.";
    }
    if (kind === "student" && !/^\d{3}$/.test(level)) {
      fieldErrors.level = "Choose your study level.";
    }
    if (kind === "student" && programmeId !== "other" && !UUID_PATTERN.test(programmeId)) {
      fieldErrors.programme = "Choose a programme from the list, or Other.";
    }
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      status: "error",
      message: "Check the highlighted fields and try again.",
      fieldErrors,
    };
  }

  let programmeName = "";
  let programmeCode = "";
  let programmeUuid = "";
  if (kind === "student" && programmeId && programmeId !== "other" && UUID_PATTERN.test(programmeId)) {
    const admin = createAdminClient();
    const { data } = await admin
      .from("programmes")
      .select("name, code")
      .eq("id", programmeId)
      .maybeSingle();
    programmeName = (data as { name?: string; code?: string } | null)?.name ?? "";
    programmeCode = (data as { name?: string; code?: string } | null)?.code ?? "";
    programmeUuid = programmeId;
  }

  const origin = await requestOrigin();
  const inviteNext = inviteToken ? `/invite/${inviteToken}` : "/onboarding";

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(inviteNext)}`,
      data: {
        full_name: fullName,
        acadence_signup_kind: kind,
        acadence_institution_id: kind === "institution" ? "" : institutionId,
        acadence_identifier: kind === "institution" ? "" : identifier,
        acadence_alternate_identifier:
          kind === "student" && identifierType === "jamb" ? alternateIdentifier : "",
        acadence_staff_type: kind === "staff" ? staffType : "",
        acadence_invitation_token: inviteToken,
        acadence_level: kind === "student" ? level : "",
        acadence_programme: kind === "student" ? programmeName : "",
        acadence_programme_code: kind === "student" ? programmeCode : "",
        acadence_programme_id: kind === "student" ? programmeUuid : "",
        acadence_full_name: fullName,
        acadence_first_name: firstName,
        acadence_last_name: lastName,
        acadence_phone: text(formData, "phone"),
        acadence_institution_name: kind === "institution" ? institutionName : "",
        acadence_institution_slug: kind === "institution" ? institutionSlug : "",
        acadence_institution_type: kind === "institution" ? institutionType : "",
      },
    },
  });

  if (error) {
    return {
      status: "error",
      message:
        error.message.toLowerCase().includes("already")
          ? "An account already exists for that email address. Sign in instead."
          : "The account could not be created. Check the details and try again.",
    };
  }

  if (data.user && data.user.identities?.length === 0) {
    return {
      status: "error",
      message: "An account already exists for that email address. Sign in instead.",
    };
  }

  // With email confirmation disabled Supabase returns a session and the person
  // can act immediately.
  if (data.session) {
    if (inviteToken) {
      const { error: acceptError } = await supabase.rpc("accept_invitation_token", {
        p_token: inviteToken,
      });
      revalidatePath("/", "layout");
      if (acceptError) {
        console.error("[signup] invited role assignment failed", acceptError.code, acceptError.message);
        redirect(`/invite/${inviteToken}`);
      }
      redirect("/onboarding");
    }
    redirect("/onboarding");
  }

  // With email confirmation on there is no session yet, so send the person to
  // a page that explains the next steps: confirm the email, then wait for review
  // (or, for an invitation, get the invited role assigned automatically).
  const next = new URLSearchParams({ email, kind });
  if (inviteToken) next.set("invite", inviteToken);
  redirect(`/sign-up/confirm-email?${next.toString()}`);
}
