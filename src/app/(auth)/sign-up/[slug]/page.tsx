import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, GraduationCap, UserRound } from "lucide-react";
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
    <div className="mx-auto w-full max-w-[36rem]">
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

      <div className="rounded-[1.75rem] border border-white/80 bg-white/90 p-6 shadow-[0_30px_70px_-38px_rgba(10,22,48,0.45)] backdrop-blur-xl sm:p-8">
        <p className="text-[0.66rem] font-bold uppercase tracking-[0.16em] text-primary">Create your account</p>
        <h1 className="mt-2 font-heading text-[2rem] font-bold leading-[1.08] tracking-[-0.04em] text-[#071126]">
          Sign up at {institution.name}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Choose the account that fits you.
        </p>

        {!isSupabaseConfigured && (
          <p className="mt-4 rounded-xl border border-chart-5/30 bg-chart-5/10 px-3.5 py-2.5 text-xs text-chart-5">
            Supabase is not configured yet, so sign-up cannot complete in this environment.
          </p>
        )}

        <div className="mt-7 space-y-3">
          <Link
            href={`/sign-up/staff?institution=${institution.slug}`}
            className="group flex items-start gap-4 rounded-2xl border border-border/80 bg-white p-4 transition-all hover:border-primary/40 hover:bg-[#F8FBFF]"
          >
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
              <UserRound className="size-5" />
            </span>
            <span className="flex-1">
              <span className="flex items-center justify-between gap-2 font-heading text-[0.98rem] font-semibold text-[#071126]">
                Staff
                <span className="grid size-8 place-items-center rounded-full bg-primary/8 text-primary transition-transform group-hover:translate-x-0.5">
                  <ArrowRight className="size-3.5" />
                </span>
              </span>
              <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">
                Sign up as teaching staff or non-teaching staff with your staff number.
              </span>
            </span>
          </Link>

          <Link
            href={`/sign-up/student?institution=${institution.slug}`}
            className="group flex items-start gap-4 rounded-2xl border border-border/80 bg-white p-4 transition-all hover:border-primary/40 hover:bg-[#F8FBFF]"
          >
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[#12B8A6]/12 text-[#0A8E80]">
              <GraduationCap className="size-5" />
            </span>
            <span className="flex-1">
              <span className="flex items-center justify-between gap-2 font-heading text-[0.98rem] font-semibold text-[#071126]">
                Student
                <span className="grid size-8 place-items-center rounded-full bg-primary/8 text-primary transition-transform group-hover:translate-x-0.5">
                  <ArrowRight className="size-3.5" />
                </span>
              </span>
              <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">
                Claim your student record with your matriculation or JAMB registration number.
              </span>
            </span>
          </Link>
        </div>

        <Link
          href={chooserUrl}
          className="group mt-5 flex items-center justify-between gap-3 rounded-2xl border border-primary/18 bg-gradient-to-r from-[#EAF2FF] to-[#F5F9FF] px-4 py-3.5 transition-colors hover:border-primary/40"
        >
          <span className="text-xs font-semibold text-[#0B1630]">Choose another institution</span>
          <ArrowUpRight className="size-4 shrink-0 text-primary transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </Link>

        <p className="mt-6 text-xs leading-relaxed text-muted-foreground">
          Already have an account?{" "}
          <Link href="/sign-in" className="font-semibold text-primary underline-offset-4 hover:underline">
            Sign in
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
