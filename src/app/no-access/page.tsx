import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import { Building2, GraduationCap, Mail, ShieldAlert } from "lucide-react";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { Button } from "@/components/ui/button";
import { APP_NAME } from "@/config/site";
import { COVER_IMAGES } from "@/config/visuals";
import {
  isPlatformRole,
  landingPathFor,
  ROLE_LABELS,
} from "@/lib/auth/capabilities";
import { requireUser } from "@/lib/auth/require";

export const metadata: Metadata = { title: "No institution access" };
export const dynamic = "force-dynamic";

function AccessBackdrop() {
  return (
    <>
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(160deg,#EEF5FF_0%,#F8FAFF_50%,#EAF2FF_100%)]" />
      <div aria-hidden className="orvia-grid-pattern pointer-events-none absolute inset-0 opacity-70" />
    </>
  );
}

export default async function NoAccessPage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string }>;
}) {
  const context = await requireUser();
  const params = await searchParams;
  const forbidden = params.reason === "forbidden";

  const homeHref = context.membership?.institutionId
    ? landingPathFor(context.role ?? "student")
    : isPlatformRole(context.role)
      ? "/platform"
      : null;

  if (!forbidden) {
    if (homeHref) {
      redirect(homeHref);
    }
  }

  // A signed-in member who opened a page their role cannot use gets a clear
  // message and a way back to their own dashboard instead of a redirect loop.
  if (forbidden && homeHref) {
    return (
      <main className="relative flex min-h-svh items-center justify-center overflow-hidden px-4 py-10 sm:px-6 sm:py-12">
        <AccessBackdrop />
        <div className="relative w-full max-w-3xl overflow-hidden rounded-[1.75rem] border border-white/80 bg-white/90 shadow-[0_36px_80px_-40px_rgba(10,22,48,0.45)] backdrop-blur-xl">
          <div className="relative h-40 overflow-hidden bg-[#081327] text-white">
            <Image
              src={COVER_IMAGES.campusGate}
              alt="Columned university hall in golden light"
              fill
              priority
              sizes="(min-width: 768px) 768px, 100vw"
              className="object-cover object-center"
            />
            <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-[#061025]/95 via-[#061025]/72 to-[#061025]/20" />
            <div className="relative flex h-full items-end p-6">
              <Link href="/" className="flex items-center gap-2.5">
                <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-[#4A85FF] to-[#2153DA] text-white">
                  <GraduationCap className="size-4" />
                </span>
                <span className="orvia-wordmark text-lg font-bold">{APP_NAME}</span>
              </Link>
            </div>
          </div>

          <div className="p-6 sm:p-8">
            <span className="grid size-11 place-items-center rounded-2xl bg-destructive/10 text-destructive ring-1 ring-destructive/20">
              <ShieldAlert className="size-5" />
            </span>

            <h1 className="mt-5 font-heading text-[2rem] font-bold leading-[1.08] tracking-[-0.04em] text-[#071126]">
              Access denied
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
              Your role{context.role ? ` (${ROLE_LABELS[context.role]})` : ""} cannot open that
              page. Return to your dashboard to continue.
            </p>

            <div className="mt-7 flex flex-wrap gap-2">
              <Button asChild className="h-10 rounded-xl">
                <Link href={homeHref}>Back to dashboard</Link>
              </Button>
              <SignOutButton className="h-10 rounded-xl" />
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="relative flex min-h-svh items-center justify-center overflow-hidden px-4 py-10 sm:px-6 sm:py-12">
      <AccessBackdrop />
      <div className="relative w-full max-w-5xl overflow-hidden rounded-[1.75rem] border border-white/80 bg-white/90 shadow-[0_36px_80px_-40px_rgba(10,22,48,0.45)] backdrop-blur-xl lg:grid lg:grid-cols-[0.82fr_1.18fr]">
        <div className="relative min-h-48 overflow-hidden bg-[#081327] text-white lg:min-h-full">
          <Image
            src={COVER_IMAGES.campusGate}
            alt="Columned university hall in golden light"
            fill
            priority
            sizes="(min-width: 1024px) 38vw, 100vw"
            className="object-cover object-center"
          />
          <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#061025]/95 via-[#061025]/60 to-[#061025]/35 lg:bg-gradient-to-b" />
          <div className="relative flex h-full flex-col justify-between gap-10 p-6">
            <Link href="/" className="flex w-fit items-center gap-2.5">
              <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-[#4A85FF] to-[#2153DA] text-white">
                <GraduationCap className="size-4" />
              </span>
              <span className="orvia-wordmark text-lg font-bold">{APP_NAME}</span>
            </Link>
            <div>
              <p className="text-[0.62rem] font-bold uppercase tracking-[0.18em] text-white/62">One connected academic space</p>
              <p className="mt-2 font-heading text-[1.65rem] font-bold leading-tight tracking-[-0.035em]">
                Your campus is closer than it looks.
              </p>
            </div>
          </div>
        </div>

        <div className="p-6 sm:p-8">
          <span className="grid size-11 place-items-center rounded-2xl bg-chart-5/12 text-chart-5 ring-1 ring-chart-5/25">
            <ShieldAlert className="size-5" />
          </span>

          <h1 className="mt-5 font-heading text-[2rem] font-bold leading-[1.08] tracking-[-0.04em] text-[#071126]">
            No institution yet
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
            You are signed in as{" "}
            <span className="font-semibold text-foreground">{context.user.email}</span>,
            but this account has no active membership yet. Lecturers and students can
            apply from the sign-up page; an institution may apply and is activated by
            the Orvia platform team. Either way, nothing is visible until access is
            approved.
          </p>

          <div className="mt-6 space-y-3">
            <div className="flex items-start gap-3 rounded-2xl border border-border/80 bg-muted/20 p-4">
              <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                <Mail className="size-4" />
              </span>
              <div>
                <p className="font-heading text-sm font-semibold text-[#071126]">Ask for an invitation</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  Send your exact sign-in address to your faculty or institution
                  administrator and ask them to invite you with the right role.
                </p>
              </div>
            </div>
            <Link
              href="/onboarding"
              className="flex items-start gap-3 rounded-2xl border border-primary/25 bg-primary/5 p-4 transition-colors hover:border-primary/50"
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                <Building2 className="size-4" />
              </span>
              <div>
                <p className="font-heading text-sm font-semibold text-[#071126]">Check your application</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  Sign-up requests and their review status are listed on your onboarding
                  page. Apply there if you have not started yet.
                </p>
              </div>
            </Link>
            <div className="flex items-start gap-3 rounded-2xl border border-border/80 bg-muted/20 p-4">
              <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-[#12B8A6]/12 text-[#0A8E80]">
                <Building2 className="size-4" />
              </span>
              <div>
                <p className="font-heading text-sm font-semibold text-[#071126]">Already invited?</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  Open the invitation link from your email. A pending invitation
                  becomes an active membership only after you accept it.
                </p>
              </div>
            </div>
          </div>

          {context.memberships.length > 0 && (
            <p className="mt-4 text-xs text-muted-foreground">
              Memberships found:{" "}
              {context.memberships
                .map((membership) => ROLE_LABELS[membership.role])
                .join(", ")}
              . Ask an administrator to reactivate one.
            </p>
          )}

          <div className="mt-7 flex flex-wrap gap-2">
            <SignOutButton className="h-10 rounded-xl" />
            <Button asChild variant="ghost" className="h-10 rounded-xl">
              <Link href="/">Back to home</Link>
            </Button>
          </div>
        </div>
      </div>
    </main>
  );
}
