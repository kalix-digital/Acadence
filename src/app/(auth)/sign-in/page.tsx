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
    <div className="mx-auto w-full max-w-[30rem]">
      <div className="rounded-[1.75rem] border border-white/80 bg-white/90 p-6 shadow-[0_30px_70px_-38px_rgba(10,22,48,0.45)] backdrop-blur-xl sm:p-8">
        <p className="text-[0.66rem] font-bold uppercase tracking-[0.18em] text-primary">
          Welcome back
        </p>
        <h1 className="mt-2 font-heading text-[2rem] font-bold leading-[1.08] tracking-[-0.04em] text-[#071126]">
          Sign in to Orvia
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
          Use your personal email address. Staff and students may sign up with their
          roster identifier; institutions are activated after platform approval.
        </p>

        {params.error === "link" && (
          <p
            role="alert"
            className="mt-4 rounded-xl border border-destructive/25 bg-destructive/8 px-3.5 py-2.5 text-xs text-destructive"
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

        <div className="relative my-6">
          <div className="absolute inset-0 flex items-center">
            <span className="w-full border-t border-border/70" />
          </div>
          <div className="relative flex justify-center">
            <span className="rounded-full bg-white px-3 text-[0.65rem] font-bold uppercase tracking-[0.16em] text-muted-foreground">
              Help
            </span>
          </div>
        </div>

        <p className="text-center text-sm text-muted-foreground">
          New to Orvia?{" "}
          <Link
            href="/sign-up"
            className="font-semibold text-primary underline-offset-4 hover:underline"
          >
            Create an account
          </Link>
        </p>
      </div>

      <div className="mt-4 flex items-start gap-3 rounded-2xl border border-[#2F6BFF]/15 bg-white/60 px-4 py-3.5 backdrop-blur">
        <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-primary text-[0.65rem] font-bold text-primary-foreground">
          i
        </span>
        <p className="text-xs leading-relaxed text-muted-foreground">
          Your role and institution are confirmed after review. Signed in with no
          membership yet? You will see your application status instead of an empty
          dashboard.
        </p>
      </div>

      <p className="mt-5 text-center text-xs text-muted-foreground">
        Need to register a new institution?{" "}
        <Link href="/get-started" className="font-semibold text-primary underline-offset-4 hover:underline">
          Get started
        </Link>
      </p>
    </div>
  );
}
