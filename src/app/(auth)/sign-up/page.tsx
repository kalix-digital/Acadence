import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Building2, GraduationCap } from "lucide-react";
import { isSupabaseConfigured } from "@/config/env";
import { activeInstitutionOptions } from "@/lib/institutions/signups";
import { requestOrigin, tenantHost } from "@/lib/site-url";
import { APP_NAME } from "@/config/site";

export const metadata: Metadata = { title: "Create an account" };

function institutionHref(slug: string, origin: string): string {
  try {
    const url = new URL(origin);
    const host = tenantHost(slug, url.host);
    if (host) {
      return `${url.protocol}//${host}`;
    }
  } catch {
    // fall through to path-based link
  }
  return `/sign-up/${slug}`;
}

export default async function SignUpChooserPage() {
  const institutions = await activeInstitutionOptions();
  const origin = await requestOrigin();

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
          Create an Orvia account
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          First choose your institution. Then sign up as staff or as a student
        </p>
        <p className="text-sm text-muted-foreground">
          on that institution&apos;s page. Institutions register separately.
        </p>
      </div>

      {!isSupabaseConfigured && (
        <p className="mb-4 rounded-xl border border-chart-5/30 bg-chart-5/10 px-3 py-2 text-xs text-chart-5">
          Supabase is not configured yet, so sign-up cannot complete in this environment.
        </p>
      )}

      {/* Select Your Institution card */}
      <div className="rounded-2xl border border-border/60 bg-card p-5 shadow-xl shadow-primary/10 sm:p-6">
        <div className="mb-4 flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-full bg-primary/10 text-primary">
            <Building2 className="size-5" />
          </span>
          <div>
            <h2 className="text-base font-bold text-[#071126]">Select Your Institution</h2>
            <p className="text-xs text-muted-foreground">
              Choose from the list of active institutions below.
            </p>
          </div>
        </div>

        <div className="space-y-3">
          {institutions.length === 0 ? (
            <p className="rounded-xl border border-border/70 p-4 text-sm text-muted-foreground">
              No active institutions are available yet.
            </p>
          ) : (
            institutions.map((institution) => (
              <div
                key={institution.id}
                className="flex items-center gap-3 rounded-xl border border-border/60 p-4"
              >
                <span className="grid size-12 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                  <Building2 className="size-6" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-[#071126]">{institution.name}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Sign up as staff or as a student at this institution.
                  </p>
                </div>
                <Link
                  href={institutionHref(institution.slug, origin)}
                  className="shrink-0 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
                >
                  Continue <span aria-hidden>→</span>
                </Link>
              </div>
            ))
          )}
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
            No other institutions are available at the moment.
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