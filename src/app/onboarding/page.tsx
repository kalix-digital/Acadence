import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import { ArrowRight, Clock, GraduationCap, ShieldCheck, XCircle } from "lucide-react";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { APP_NAME } from "@/config/site";
import { COVER_IMAGES } from "@/config/visuals";
import { isPlatformRole, landingPathFor } from "@/lib/auth/capabilities";
import { requireUser } from "@/lib/auth/require";
import { createClient } from "@/lib/supabase/server";
import type { SignupRequestRow } from "@/types/database";

export const metadata: Metadata = { title: "Your application" };
export const dynamic = "force-dynamic";

const KIND_LABEL = {
  institution: "Institution account",
  staff: "Staff access",
  lecturer: "Staff access",
  student: "Student access",
} as const;

const STATUS_COPY = {
  pending: "Waiting for review",
  approved: "Approved",
  rejected: "Rejected",
  cancelled: "Cancelled",
} as const;

export default async function OnboardingPage() {
  const context = await requireUser();

  // An approved account goes straight to its workspace.
  if (context.membership && context.institution) {
    redirect(landingPathFor(context.role ?? "student"));
  }
  if (isPlatformRole(context.role)) {
    redirect("/platform");
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("signup_requests")
    .select("*")
    .eq("user_id", context.user.id)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("[onboarding] could not load requests", error.message);
  }

  const requests = (data ?? []) as SignupRequestRow[];
  const institutionIds = [
    ...new Set(requests.map((row) => row.institution_id).filter(Boolean) as string[]),
  ];

  const institutions =
    institutionIds.length > 0
      ? await supabase.from("institutions").select("id, name").in("id", institutionIds)
      : { data: [], error: null };

  const names = new Map(
    ((institutions.data ?? []) as { id: string; name: string }[]).map((row) => [row.id, row.name]),
  );

  return (
    <main className="relative min-h-svh overflow-hidden bg-[linear-gradient(160deg,#EEF5FF_0%,#F8FAFF_50%,#EAF2FF_100%)] px-4 py-8 sm:px-6 sm:py-12">
      <div aria-hidden className="orvia-grid-pattern pointer-events-none absolute inset-0 opacity-70" />
      <div className="relative mx-auto w-full max-w-3xl">
        <Link href="/" className="mb-6 inline-flex items-center gap-2.5">
          <span className="grid size-10 place-items-center rounded-[0.85rem] bg-gradient-to-br from-[#4A85FF] to-[#2153DA] text-white shadow-lg shadow-primary/30">
            <GraduationCap className="size-5" />
          </span>
          <span className="orvia-wordmark text-[1.35rem] font-bold text-[#071126]">{APP_NAME}</span>
        </Link>

        <div className="relative mb-5 h-48 overflow-hidden rounded-[1.5rem] bg-[#081327] text-white shadow-xl sm:h-56">
          <Image
            src={COVER_IMAGES.registrationDesk}
            alt="Students arriving on campus in warm daylight"
            fill
            priority
            sizes="(min-width: 768px) 768px, 100vw"
            className="object-cover object-center"
          />
          <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-[#061025]/95 via-[#061025]/75 to-[#061025]/20" />
          <div className="relative flex h-full flex-col justify-end p-5 sm:p-7">
            <p className="text-[0.65rem] font-bold uppercase tracking-[0.18em] text-white/65">
              Orvia · account application
            </p>
            <p className="mt-2 font-heading text-2xl font-bold leading-tight tracking-[-0.035em] sm:text-[1.9rem]">
              Hello, {context.user.name}
            </p>
            <p className="mt-2 max-w-xl text-xs leading-relaxed text-white/72 sm:text-sm">
              Your account exists, but access is granted after review. This page shows every
              application tied to {context.user.email}.
            </p>
          </div>
        </div>

        {requests.length === 0 ? (
          <Card>
            <CardHeader>
              <CardTitle>No application found</CardTitle>
              <CardDescription>
                If you were invited by email, open the invitation link again. Otherwise start a
                fresh application.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              <Button asChild className="rounded-xl">
                <Link href="/sign-up">
                  Start an application <ArrowRight className="size-4" />
                </Link>
              </Button>
              <SignOutButton />
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {requests.map((request) => {
              const Icon =
                request.status === "approved"
                  ? ShieldCheck
                  : request.status === "rejected"
                    ? XCircle
                    : Clock;
              return (
                <Card key={request.id}>
                  <CardHeader>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <CardTitle className="flex items-center gap-2">
                          <Icon className="size-4 text-primary" />
                          {KIND_LABEL[request.kind]}
                        </CardTitle>
                        <CardDescription>
                          {request.kind === "institution"
                            ? request.institution_name
                            : names.get(request.institution_id ?? "") ?? "Institution"}
                          {request.kind === "staff" && request.staff_type
                            ? request.staff_type === "teaching"
                              ? " · Teaching staff"
                              : " · Non-teaching staff"
                            : ""}
                          {request.identifier ? ` · ${request.identifier}` : ""}
                        </CardDescription>
                      </div>
                      <Badge variant={request.status === "approved" ? "default" : "outline"} className="rounded-full">
                        {STATUS_COPY[request.status]}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm text-muted-foreground">
                    {request.status === "pending" && (
                      <p>
                        {request.kind === "institution"
                          ? "A platform super admin reviews new institutions before they are activated."
                          : "Your institution reviews roster claims. Nothing else is needed from you."}
                      </p>
                    )}
                    {request.status === "approved" && (
                      <p>Approved. Refresh this page or sign in again to enter your workspace.</p>
                    )}
                    {request.review_note && (
                      <p className="rounded-lg border border-border/70 bg-muted/40 px-3 py-2 text-xs">
                        Reviewer note: {request.review_note}
                      </p>
                    )}
                  </CardContent>
                </Card>
              );
            })}

            <div className="flex items-center justify-between rounded-2xl border border-border/70 bg-white/70 px-4 py-3 backdrop-blur">
              <Link
                href="/sign-in"
                className="text-xs font-semibold text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
              >
                Sign in again
              </Link>
              <SignOutButton />
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
