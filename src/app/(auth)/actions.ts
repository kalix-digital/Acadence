"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { isSupabaseConfigured } from "@/config/env";
import { createClient } from "@/lib/supabase/server";
import { ACTIVE_INSTITUTION_COOKIE } from "@/lib/auth/membership";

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

function originFromHeaders(host: string | null, protocol: string | null) {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL;
  if (!host) return "http://localhost:3000";
  return `${protocol ?? "http"}://${host}`;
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
      role: string;
      institution_id: string | null;
      institutions: { slug: string; status: string } | null;
    }[];
    const platform = rows.some(
      (row) =>
        (row.role === "super_admin" || row.role === "platform_staff") &&
        !row.institution_id,
    );
    const cookieStore = await cookies();
    const preferred = cookieStore.get(ACTIVE_INSTITUTION_COOKIE)?.value;
    let member = preferred
      ? rows.find(
          (row) =>
            row.role !== "super_admin" &&
            row.role !== "platform_staff" &&
            row.institution_id === preferred &&
            row.institutions?.status === "active" &&
            row.institutions?.slug,
        )
      : undefined;
    if (!member) {
      member = rows.find(
        (row) =>
          row.role !== "super_admin" &&
          row.role !== "platform_staff" &&
          row.institutions?.status === "active" &&
          row.institutions?.slug,
      );
    }
    if (!platform && member?.institutions?.slug) {
      const headerStore = await headers();
      const host = headerStore.get("host") ?? "localhost:3000";
      const protocol = headerStore.get("x-forwarded-proto") ?? "http";
      const apexHost = host.split(":")[0];
      const parts = apexHost.split(".");
      const apex = parts.length >= 4 ? parts.slice(1).join(".") : apexHost;
      const targetPath =
        member.role === "lecturer"
          ? "/lecturer"
          : member.role === "student"
            ? "/student"
            : "/institution";
      redirect(
        `${protocol}://${member.institutions.slug}.${apex}${next === "/onboarding" ? targetPath : next}`,
      );
    }
  }

  redirect(next);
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

  const headerStore = await headers();
  const origin = originFromHeaders(
    headerStore.get("host"),
    headerStore.get("x-forwarded-proto"),
  );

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
