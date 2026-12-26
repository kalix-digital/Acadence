import type { Metadata } from "next";
import Link from "next/link";
import { GraduationCap } from "lucide-react";
import { SignInForm } from "@/app/(auth)/sign-in/sign-in-form";
import { isSupabaseConfigured } from "@/config/env";
import { APP_NAME } from "@/config/site";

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
    <div className="relative z-10">
      {/* Logo above card */}
      <div className="mb-6 flex items-center justify-center gap-2.5">
        <span className="grid size-10 place-items-center rounded-xl bg-primary text-primary-foreground shadow-lg shadow-primary/30">
          <GraduationCap className="size-5" />
        </span>
        <span className="text-lg font-bold tracking-tight text-[#071126]">{APP_NAME}</span>
      </div>

      <div className="rounded-2xl border border-border/60 bg-card p-6 shadow-xl shadow-primary/10 sm:p-8">
        <h1 className="text-center text-2xl font-bold tracking-tight text-[#071126]">
          Sign in to Orvia
        </h1>
        <p className="mt-2 text-center text-sm leading-relaxed text-muted-foreground">
          Use your personal email address. Staff and students
          <br />
          may sign up with their roster identifier; institutions
          <br />
          are activated after platform approval.
        </p>

        {params.error === "link" && (
          <p
            role="alert"
            className="mt-4 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
          >
            That link is invalid or has expired. Request a new one below.
          </p>
        )}

        <div className="mt-6">
          <SignInForm
            next={safeNext(params.next)}
            configured={isSupabaseConfigured}
            defaultEmail={email?.trim() ?? ""}
          />
        </div>

        {/* Help divider */}
        <div className="relative my-6">
          <div className="absolute inset-0 flex items-center">
            <span className="w-full border-t border-border/60" />
          </div>
          <div className="relative flex justify-center">
            <span className="bg-card px-3 text-xs text-muted-foreground">Help</span>
          </div>
        </div>

        <p className="text-center text-sm">
          New to Orvia?{" "}
          <Link
            href="/sign-up"
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            Create an account
          </Link>
        </p>
      </div>

      {/* Info box below card */}
      <div className="mt-6 flex items-start gap-3 rounded-xl border border-primary/20 bg-primary/5 px-4 py-3">
        <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-primary text-[0.65rem] font-bold text-primary-foreground">
          i
        </span>
        <p className="text-xs leading-relaxed text-muted-foreground">
          Your role and institution are confirmed after review. Signed in with no membership yet? You will see your application status instead of an empty dashboard.
        </p>
      </div>
    </div>
  );
}