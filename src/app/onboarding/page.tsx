import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Clock, ShieldCheck, XCircle } from "lucide-react";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
    <main className="mx-auto flex min-h-screen w-full max-w-2xl flex-col justify-center gap-6 px-6 py-16">
      <div>
        <p className="text-[0.7rem] font-medium uppercase tracking-[0.16em] text-muted-foreground">
          Acadence · account application
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">
          Hello, {context.user.name}
        </h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Your account exists, but access is granted after review. This page shows every
          application tied to {context.user.email}.
        </p>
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
                    <Badge variant={request.status === "approved" ? "default" : "outline"}>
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

          <div className="flex items-center justify-between">
            <Link
              href="/sign-in"
              className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              Sign in again
            </Link>
            <SignOutButton />
          </div>
        </div>
      )}
    </main>
  );
}
