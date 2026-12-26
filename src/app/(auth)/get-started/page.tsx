import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, GraduationCap, Building2, UsersRound } from "lucide-react";
import { APP_NAME } from "@/config/site";

export const metadata: Metadata = { title: "Get started" };

export default function GetStartedPage() {
  return (
    <div className="relative z-10">
      {/* Top bar: logo left, back button right */}
      <div className="mb-8 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground shadow-lg shadow-primary/30">
            <GraduationCap className="size-4" />
          </span>
          <span className="text-base font-bold tracking-tight text-[#071126]">{APP_NAME}</span>
        </div>
        <Link
          href="/sign-in"
          className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-card px-4 py-2 text-sm font-medium text-[#071126] transition-colors hover:bg-muted"
        >
          <span aria-hidden>←</span> Back to Sign In
        </Link>
      </div>

      {/* Headings */}
      <div className="mb-6 text-center">
        <h1 className="text-2xl font-bold tracking-tight text-[#071126] sm:text-3xl">
          Get started with Orvia
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Choose how you want to begin. Register your institution or join one
          that is already on Orvia.
        </p>
      </div>

      {/* Choice card */}
      <div className="rounded-2xl border border-border/60 bg-card p-5 shadow-xl shadow-primary/10 sm:p-6">
        <div className="space-y-3">
          <Link
            href="/register-institution"
            className="group flex items-start gap-4 rounded-xl border border-border/60 p-4 transition-colors hover:border-primary/40 hover:bg-muted/40"
          >
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
              <Building2 className="size-5" />
            </span>
            <span className="flex-1">
              <span className="flex items-center justify-between gap-2 text-sm font-bold text-[#071126]">
                Register a school
                <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
              </span>
              <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                Create a new institution account. A platform super admin reviews
                and activates it.
              </span>
            </span>
          </Link>

          <Link
            href="/sign-up"
            className="group flex items-start gap-4 rounded-xl border border-border/60 p-4 transition-colors hover:border-primary/40 hover:bg-muted/40"
          >
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
              <UsersRound className="size-5" />
            </span>
            <span className="flex-1">
              <span className="flex items-center justify-between gap-2 text-sm font-bold text-[#071126]">
                Join a school
                <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
              </span>
              <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                Sign up as staff or as a student at an institution that is
                already on Orvia.
              </span>
            </span>
          </Link>
        </div>

        {/* OR divider */}
        <div className="relative my-5">
          <div className="absolute inset-0 flex items-center">
            <span className="w-full border-t border-border/60" />
          </div>
          <div className="relative flex justify-center">
            <span className="bg-card px-3 text-xs font-medium text-muted-foreground">OR</span>
          </div>
        </div>

        {/* Info banner */}
        <div className="flex items-start gap-3 rounded-xl bg-primary/5 px-4 py-3">
          <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-primary text-[0.65rem] font-bold text-primary-foreground">
            i
          </span>
          <p className="text-xs leading-relaxed text-muted-foreground">
            New institutions start with a verified onboarding request. Staff and
            students join through an invitation or approved institution code.
          </p>
        </div>
      </div>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link href="/sign-in" className="font-medium text-primary underline-offset-4 hover:underline">
          Sign in.
        </Link>
      </p>

      {/* Footer */}
      <footer className="mt-10 border-t border-border/40 pt-4 text-center text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-2">
          <GraduationCap className="size-3.5 text-primary" />
          <span className="font-semibold text-[#071126]">{APP_NAME}</span>
          <span className="text-border">|</span>
          One connected academic space.
        </span>
      </footer>
    </div>
  );
}