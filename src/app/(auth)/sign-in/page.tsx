import type { Metadata } from "next";
import Link from "next/link";
import { SignInForm } from "@/app/(auth)/sign-in/sign-in-form";
import { isSupabaseConfigured } from "@/config/env";

export const metadata: Metadata = { title: "Sign in" };

function safeNext(value: string | string[] | undefined) {
  const candidate = Array.isArray(value) ? value[0] : value;
  if (!candidate || !candidate.startsWith("/") || candidate.startsWith("//")) {
    return "/onboarding";
  }
  return candidate;
}

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[]; error?: string; email?: string | string[] }>;
}) {
  const params = await searchParams;
  const email = Array.isArray(params.email) ? params.email[0] : params.email;

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Sign in to Acadence</h1>
      <p className="mt-1.5 text-sm text-muted-foreground">
        Use your personal email address. Staff and students may sign up with their roster
        identifier; institutions are activated after platform approval.
      </p>

      {params.error === "link" && (
        <p
          role="alert"
          className="mt-4 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          That link is invalid or has expired. Request a new one below.
        </p>
      )}

      <div className="mt-7">
        <SignInForm
          next={safeNext(params.next)}
          configured={isSupabaseConfigured}
          defaultEmail={email?.trim() ?? ""}
        />
      </div>

      <p className="mt-6 text-sm">
        New to Acadence?{" "}
        <Link
          href="/sign-up"
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          Create an account
        </Link>
      </p>

      <p className="mt-6 text-xs leading-relaxed text-muted-foreground">
        Your role and institution are confirmed after review. Signed in with no membership
        yet? You will see your application status instead of an empty dashboard.
      </p>
    </div>
  );
}
