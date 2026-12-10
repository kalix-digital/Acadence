import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Building2, GraduationCap, UserRound } from "lucide-react";
import { isSupabaseConfigured } from "@/config/env";

export const metadata: Metadata = { title: "Create an account" };

const options = [
  {
    href: "/sign-up/institution",
    title: "Institution",
    description:
      "Register your institution. A platform super admin approves it before the tenant goes live.",
    icon: Building2,
  },
  {
    href: "/sign-up/lecturer",
    title: "Lecturer",
    description:
      "Claim your staff record with your staff number. Your institution approves the claim.",
    icon: UserRound,
  },
  {
    href: "/sign-up/student",
    title: "Student",
    description:
      "Claim your student record with your matriculation number, or your JAMB registration number.",
    icon: GraduationCap,
  },
];

export default function SignUpChooserPage() {
  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Create an Acadence account</h1>
      <p className="mt-1.5 text-sm text-muted-foreground">
        Choose the account that fits you. Lecturers and students can sign up directly; an
        institution is activated after platform approval.
      </p>

      {!isSupabaseConfigured && (
        <p className="mt-4 rounded-xl border border-chart-5/30 bg-chart-5/10 px-3 py-2 text-xs text-chart-5">
          Supabase is not configured yet, so sign-up cannot complete in this environment.
        </p>
      )}

      <div className="mt-7 space-y-3">
        {options.map((option) => {
          const Icon = option.icon;
          return (
            <Link
              key={option.href}
              href={option.href}
              className="group flex items-start gap-3 rounded-xl border border-border/70 p-4 transition-colors hover:border-primary/40 hover:bg-muted/40"
            >
              <span className="rounded-lg bg-primary/10 p-2 text-primary">
                <Icon className="size-4" />
              </span>
              <span className="flex-1">
                <span className="flex items-center justify-between gap-2 text-sm font-medium">
                  {option.title}
                  <ArrowRight className="size-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                </span>
                <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                  {option.description}
                </span>
              </span>
            </Link>
          );
        })}
      </div>

      <p className="mt-8 text-xs leading-relaxed text-muted-foreground">
        Already have an account?{" "}
        <Link href="/sign-in" className="underline-offset-4 hover:text-foreground hover:underline">
          Sign in
        </Link>
        . Joining a team by invitation still works exactly as before.
      </p>
    </div>
  );
}
