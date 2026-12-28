import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Building2 } from "lucide-react";
import { isSupabaseConfigured } from "@/config/env";
import { activeInstitutionOptions } from "@/lib/institutions/signups";
import { requestOrigin, tenantHost } from "@/lib/site-url";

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
    <div className="w-full">
      <div className="mb-6 flex items-center justify-between gap-3">
        <p className="text-[0.66rem] font-bold uppercase tracking-[0.18em] text-primary">
          Join your campus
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
          Create an Orvia account
        </h1>
        <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-muted-foreground">
          First choose your institution. Then sign up as staff or as a student on that
          institution&apos;s page. Institutions register separately.
        </p>
      </div>

      {!isSupabaseConfigured && (
        <p className="mb-4 rounded-xl border border-chart-5/30 bg-chart-5/10 px-3.5 py-2.5 text-xs text-chart-5">
          Supabase is not configured yet, so sign-up cannot complete in this environment.
        </p>
      )}

      <div className="rounded-[1.75rem] border border-white/80 bg-white/90 p-5 shadow-[0_30px_70px_-38px_rgba(10,22,48,0.45)] backdrop-blur-xl sm:p-7">
        <div className="mb-5 flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-2xl bg-primary/10 text-primary">
            <Building2 className="size-5" />
          </span>
          <div>
            <h2 className="font-heading text-[1.05rem] font-semibold tracking-[-0.02em] text-[#071126]">
              Select Your Institution
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Choose from the list of active institutions below.
            </p>
          </div>
        </div>

        <div className="space-y-3">
          {institutions.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border p-5 text-sm text-muted-foreground">
              No active institutions are available yet.
            </div>
          ) : (
            institutions.map((institution) => (
              <div
                key={institution.id}
                className="group flex flex-col gap-3 rounded-2xl border border-border/80 bg-white p-3.5 transition-colors hover:border-primary/35 hover:bg-[#F8FBFF] sm:flex-row sm:items-center"
              >
                <span className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-xl border border-border/70 bg-white p-1.5">
                  {institution.logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={institution.logoUrl}
                      alt={`${institution.name} logo`}
                      className="size-full object-contain"
                    />
                  ) : (
                    <Building2 className="size-6 text-muted-foreground" aria-hidden />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-heading text-[0.95rem] font-semibold tracking-[-0.015em] text-[#071126]">
                    {institution.name}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    Sign up as staff or as a student at this institution.
                  </p>
                </div>
                <Link
                  href={institutionHref(institution.slug, origin)}
                  className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full bg-gradient-to-br from-[#3270FF] to-[#1E4FD8] px-4 text-xs font-semibold text-white shadow-[0_10px_20px_-12px_rgba(47,107,255,0.85)] transition-all hover:brightness-110"
                >
                  Continue <ArrowRight className="size-3.5" />
                </Link>
              </div>
            ))
          )}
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
          href="/register-institution"
          className="group flex items-center justify-between gap-3 rounded-2xl border border-primary/18 bg-gradient-to-r from-[#EAF2FF] to-[#F5F9FF] px-4 py-3.5 transition-colors hover:border-primary/40"
        >
          <span>
            <span className="block font-heading text-sm font-semibold text-[#071126]">Register a new institution</span>
            <span className="mt-0.5 block text-xs text-muted-foreground">Bring a new school onto Orvia.</span>
          </span>
          <ArrowUpRight className="size-4 shrink-0 text-primary transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </Link>

        <div className="mt-4 flex items-start gap-3 rounded-2xl bg-primary/5 px-4 py-3">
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
        <Link href="/sign-in" className="font-semibold text-primary underline-offset-4 hover:underline">
          Sign in.
        </Link>
      </p>
    </div>
  );
}
