import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Building2, GraduationCap, UserRound } from "lucide-react";
import { isSupabaseConfigured } from "@/config/env";
import { activeInstitutionOptions } from "@/lib/institutions/signups";
import { requestOrigin } from "@/lib/site-url";

export const metadata: Metadata = { title: "Create an account" };

function institutionHref(slug: string, origin: string): string {
  try {
    const url = new URL(origin);
    const host = url.host;
    const isApexVercel = /^[a-z0-9-]+\.vercel\.app$/i.test(host);
    if (isApexVercel) {
      return `${url.protocol}//${slug}.${host}`;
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
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Create an Acadence account</h1>
      <p className="mt-1.5 text-sm text-muted-foreground">
        First choose your institution. Then sign up as a lecturer or a student on that
        institution&apos;s page. Institutions register separately.
      </p>

      {!isSupabaseConfigured && (
        <p className="mt-4 rounded-xl border border-chart-5/30 bg-chart-5/10 px-3 py-2 text-xs text-chart-5">
          Supabase is not configured yet, so sign-up cannot complete in this environment.
        </p>
      )}

      <div className="mt-7 space-y-3">
        {institutions.length === 0 ? (
          <p className="rounded-xl border border-border/70 p-4 text-sm text-muted-foreground">
            No active institutions are available yet.
          </p>
        ) : (
          institutions.map((institution) => (
            <Link
              key={institution.id}
              href={institutionHref(institution.slug, origin)}
              className="group flex items-start gap-3 rounded-xl border border-border/70 p-4 transition-colors hover:border-primary/40 hover:bg-muted/40"
            >
              <span className="rounded-lg bg-primary/10 p-2 text-primary">
                <Building2 className="size-4" />
              </span>
              <span className="flex-1">
                <span className="flex items-center justify-between gap-2 text-sm font-medium">
                  {institution.name}
                  <ArrowRight className="size-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                </span>
                <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                  Sign up as a lecturer or a student at this institution.
                </span>
              </span>
            </Link>
          ))
        )}
      </div>

      <div className="mt-7 flex flex-wrap gap-3 text-sm">
        <Link
          href="/register-institution"
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          Register a new institution
        </Link>
      </div>

      <p className="mt-8 text-xs leading-relaxed text-muted-foreground">
        Already have an account?{" "}
        <Link href="/sign-in" className="underline-offset-4 hover:text-foreground hover:underline">
          Sign in
        </Link>
        .
      </p>
    </div>
  );
}