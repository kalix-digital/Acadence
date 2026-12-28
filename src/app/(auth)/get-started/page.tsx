import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Building2, GraduationCap, UsersRound } from "lucide-react";

export const metadata: Metadata = { title: "Get started" };

export default function GetStartedPage() {
  return (
    <div className="w-full">
      <div className="mb-6 flex items-center justify-between gap-3">
        <p className="text-[0.66rem] font-bold uppercase tracking-[0.18em] text-primary">
          Start here
        </p>
        <Link
          href="/sign-in"
          className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border/80 bg-white/75 px-4 text-xs font-semibold text-[#0B1630] backdrop-blur transition-colors hover:border-primary/30 hover:bg-white"
        >
          <span aria-hidden>←</span> Back to Sign In
        </Link>
      </div>

      <div className="mb-6">
        <h1 className="font-heading text-[2rem] font-bold leading-[1.08] tracking-[-0.04em] text-[#071126] sm:text-[2.35rem]">
          Get started with Orvia
        </h1>
        <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-muted-foreground">
          Choose how you want to begin. Register your institution or join one that is
          already on Orvia.
        </p>
      </div>

      <div className="rounded-[1.75rem] border border-white/80 bg-white/90 p-5 shadow-[0_30px_70px_-38px_rgba(10,22,48,0.45)] backdrop-blur-xl sm:p-7">
        <div className="space-y-3">
          <Link
            href="/register-institution"
            className="group flex items-start gap-4 rounded-2xl border border-border/80 bg-white p-4 transition-all hover:border-primary/40 hover:bg-[#F8FBFF]"
          >
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[#E9F1FF] to-[#DCEAFF] text-primary ring-1 ring-primary/10">
              <Building2 className="size-5" />
            </span>
            <span className="flex-1">
              <span className="flex items-center justify-between gap-2 font-heading text-[0.98rem] font-semibold tracking-[-0.015em] text-[#071126]">
                Register a school
                <span className="grid size-8 place-items-center rounded-full bg-primary/8 text-primary transition-transform group-hover:translate-x-0.5">
                  <ArrowRight className="size-3.5" />
                </span>
              </span>
              <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">
                Create a new institution account. A platform super admin reviews and
                activates it.
              </span>
            </span>
          </Link>

          <Link
            href="/sign-up"
            className="group flex items-start gap-4 rounded-2xl border border-border/80 bg-white p-4 transition-all hover:border-primary/40 hover:bg-[#F8FBFF]"
          >
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[#E6FAF6] to-[#D5F4EE] text-[#0A8E80] ring-1 ring-[#12B8A6]/10">
              <UsersRound className="size-5" />
            </span>
            <span className="flex-1">
              <span className="flex items-center justify-between gap-2 font-heading text-[0.98rem] font-semibold tracking-[-0.015em] text-[#071126]">
                Join a school
                <span className="grid size-8 place-items-center rounded-full bg-primary/8 text-primary transition-transform group-hover:translate-x-0.5">
                  <ArrowRight className="size-3.5" />
                </span>
              </span>
              <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">
                Sign up as staff or as a student at an institution that is already on Orvia.
              </span>
            </span>
          </Link>
        </div>

        <div className="relative my-5">
          <div className="absolute inset-0 flex items-center">
            <span className="w-full border-t border-border/70" />
          </div>
          <div className="relative flex justify-center">
            <span className="rounded-full bg-white px-3 text-[0.65rem] font-bold uppercase tracking-[0.16em] text-muted-foreground">
              OR
            </span>
          </div>
        </div>

        <Link
          href="/sign-up"
          className="group flex items-center justify-between gap-3 rounded-2xl border border-primary/18 bg-gradient-to-r from-[#EAF2FF] to-[#F5F9FF] px-4 py-3.5 transition-colors hover:border-primary/40"
        >
          <span className="flex items-center gap-3">
            <GraduationCap className="size-4 shrink-0 text-primary" />
            <span className="text-xs font-semibold text-[#0B1630]">
              Already invited by your institution? Continue to sign up.
            </span>
          </span>
          <ArrowUpRight className="size-4 shrink-0 text-primary transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </Link>

        <div className="mt-4 flex items-start gap-3 rounded-2xl bg-primary/5 px-4 py-3">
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
        <Link href="/sign-in" className="font-semibold text-primary underline-offset-4 hover:underline">
          Sign in.
        </Link>
      </p>
    </div>
  );
}
