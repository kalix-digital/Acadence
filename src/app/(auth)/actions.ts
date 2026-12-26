"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { isSupabaseConfigured } from "@/config/env";
import { createClient } from "@/lib/supabase/server";
import { isPlatformRole } from "@/lib/auth/capabilities";
import { ACTIVE_INSTITUTION_COOKIE } from "@/lib/auth/membership";
import { apexHost, requestOrigin, tenantHost } from "@/lib/site-url";
import type { MembershipRole } from "@/types/database";

export type AuthFormState = {
  status: "idle" | "error" | "success";
  message?: string;
};

const CONFIG_MESSAGE =
  "Supabase is not configured for this environment. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY, then restart the app.";

/** Only allow same-origin relative paths as post-auth destinations. */
function safeNext(value: string | null | undefined) {
  // Onboarding sends approved accounts straight to their workspace and shows
  // pending applicants their application status.
  if (!value) return "/onboarding";
  if (!value.startsWith("/") || value.startsWith("//")) return "/onboarding";
  if (value.startsWith("/sign-in") || value.startsWith("/forgot-password")) {
    return "/onboarding";
  }
  return value;
}

export async function signInAction(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  if (!isSupabaseConfigured) {
    return { status: "error", message: CONFIG_MESSAGE };
  }

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const next = safeNext(String(formData.get("next") ?? ""));

  if (!email || !password) {
    return { status: "error", message: "Enter your email address and password." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    return {
      status: "error",
      message:
        error.message === "Email not confirmed"
          ? "Confirm your email address before signing in. Check your inbox for the verification link."
          : "Those credentials do not match an active account.",
    };
  }

  // Institution-scoped access: non-platform users land on their institution subdomain.
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) {
    const { data } = await supabase
      .from("institution_memberships")
      .select("role, institution_id, institutions ( slug, status )")
      .eq("user_id", user.id)
      .eq("status", "active");
    const rows = (data ?? []) as unknown as {
      role: MembershipRole;
      institution_id: string | null;
      institutions: { slug: string; status: string } | null;
    }[];
    const platform = rows.some(
      (row) => isPlatformRole(row.role) && !row.institution_id,
    );
    const cookieStore = await cookies();
    if (platform) {
      // Platform staff always return to the platform after sign-in. Clear any
      // tenant left open before sign-out and ignore tenant destinations so a
      // re-login never drops them straight into a tenant.
      const target = next.startsWith("/platform") ? next : "/platform";
      const headerStore = await headers();
      const host = headerStore.get("host") ?? "localhost:3000";
      const protocol = headerStore.get("x-forwarded-proto") ?? "http";
      const apex = apexHost(host);
      redirect(`${protocol}://${apex}/auth/clear-institution?next=${encodeURIComponent(target)}`);
    }
    const preferred = cookieStore.get(ACTIVE_INSTITUTION_COOKIE)?.value;
    let member = preferred
      ? rows.find(
          (row) =>
            !isPlatformRole(row.role) &&
            row.institution_id === preferred &&
            row.institutions?.status === "active" &&
            row.institutions?.slug,
        )
      : undefined;
    if (!member) {
      member = rows.find(
        (row) =>
          !isPlatformRole(row.role) &&
          row.institutions?.status === "active" &&
          row.institutions?.slug,
      );
    }
    if (member?.institutions?.slug) {
      const headerStore = await headers();
      const host = headerStore.get("host") ?? "localhost:3000";
      const protocol = headerStore.get("x-forwarded-proto") ?? "http";
      const targetHost = tenantHost(member.institutions.slug, host);
      const targetPath =
        member.role === "lecturer"
          ? "/lecturer"
          : member.role === "student"
            ? "/student"
            : member.role === "staff"
              ? "/shared/calendar"
              : "/institution";
      if (targetHost) {
        redirect(
          `${protocol}://${targetHost}${next === "/onboarding" ? targetPath : next}`,
        );
      }
    }
  }

  redirect(next);
}

/** Clears the active-institution cookie when a user signs out. */
export async function clearActiveInstitutionAction() {
  const cookieStore = await cookies();
  cookieStore.delete(ACTIVE_INSTITUTION_COOKIE);
}

export async function requestPasswordResetAction(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  if (!isSupabaseConfigured) {
    return { status: "error", message: CONFIG_MESSAGE };
  }

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!email) {
    return { status: "error", message: "Enter the email address on your account." };
  }

  const origin = await requestOrigin();

  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/auth/callback?next=/reset-password`,
  });

  // Always report success so the form cannot be used to enumerate accounts.
  return {
    status: "success",
    message:
      "If an account exists for that address, a password reset link is on its way.",
  };
}

export async function updatePasswordAction(
  _previous: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  if (!isSupabaseConfigured) {
    return { status: "error", message: CONFIG_MESSAGE };
  }

  const password = String(formData.get("password") ?? "");
  const confirmation = String(formData.get("confirmPassword") ?? "");

  if (password.length < 10) {
    return {
      status: "error",
      message: "Use at least 10 characters for your new password.",
    };
  }
  if (password !== confirmation) {
    return { status: "error", message: "The passwords do not match." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      status: "error",
      message: "This reset link has expired. Request a new password reset email.",
    };
  }

  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    return { status: "error", message: error.message };
  }

  redirect("/institution");
}
