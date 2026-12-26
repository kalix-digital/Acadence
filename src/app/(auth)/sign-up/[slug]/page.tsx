import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, GraduationCap, UserRound } from "lucide-react";
import { redirect } from "next/navigation";
import { isSupabaseConfigured } from "@/config/env";
import { activeInstitutionBySlug } from "@/lib/institutions/signups";
import { apexChooserUrl } from "@/lib/site-url";

export const metadata: Metadata = { title: "Sign up" };

export default async function InstitutionSignUpPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const chooserUrl = await apexChooserUrl();
  const institution = await activeInstitutionBySlug(slug);
  if (!institution) redirect(chooserUrl);

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">
        Sign up at {institution.name}
      </h1>
      <p className="mt-1.5 text-sm text-muted-foreground">
        Choose the account that fits you.
      </p>

      {!isSupabaseConfigured && (
        <p className="mt-4 rounded-xl border border-chart-5/30 bg-chart-5/10 px-3 py-2 text-xs text-chart-5">
          Supabase is not configured yet, so sign-up cannot complete in this environment.
        </p>
      )}

      <div className="mt-7 space-y-3">
        <Link
          href={`/sign-up/staff?institution=${institution.slug}`}
          className="group flex items-start gap-3 rounded-xl border border-border/70 p-4 transition-colors hover:border-primary/40 hover:bg-muted/40"
        >
          <span className="rounded-lg bg-primary/10 p-2 text-primary">
            <UserRound className="size-4" />
          </span>
          <span className="flex-1">
            <span className="flex items-center justify-between gap-2 text-sm font-medium">
              Staff
              <ArrowRight className="size-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
            </span>
            <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
              Sign up as teaching staff or non-teaching staff with your staff number.
            </span>
          </span>
        </Link>
        <Link
          href={`/sign-up/student?institution=${institution.slug}`}
          className="group flex items-start gap-3 rounded-xl border border-border/70 p-4 transition-colors hover:border-primary/40 hover:bg-muted/40"
        >
          <span className="rounded-lg bg-primary/10 p-2 text-primary">
            <GraduationCap className="size-4" />
          </span>
          <span className="flex-1">
            <span className="flex items-center justify-between gap-2 text-sm font-medium">
              Student
              <ArrowRight className="size-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
            </span>
            <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
              Claim your student record with your matriculation or JAMB registration number.
            </span>
          </span>
        </Link>
      </div>

      <p className="mt-8 text-xs leading-relaxed text-muted-foreground">
        Already have an account?{" "}
        <Link href="/sign-in" className="underline-offset-4 hover:text-foreground hover:underline">
          Sign in
        </Link>
        .{" "}
        <Link href={chooserUrl} className="underline-offset-4 hover:text-foreground hover:underline">
          Choose another institution
        </Link>
        .
      </p>
    </div>
  );
}