import type { Metadata } from "next";
import { Check, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { approveSignupAction, rejectSignupAction } from "@/app/platform/signups/actions";
import { requireCapability } from "@/lib/auth/require";
import { formatDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { SignupRequestRow } from "@/types/database";

export const metadata: Metadata = { title: "Sign-up requests" };

const KIND_LABEL = {
  institution: "Institution",
  staff: "Staff claim",
  lecturer: "Lecturer claim",
  student: "Student claim",
} as const;

export default async function PlatformSignupsPage({
  searchParams,
}: {
  searchParams: Promise<{ approved?: string; rejected?: string; error?: string }>;
}) {
  const context = await requireCapability("manage_signups");
  const params = await searchParams;
  const supabase = await createClient();

  const { data: requests, error } = await supabase
    .from("signup_requests")
    .select("*")
    .eq("status", "pending")
    .order("created_at", { ascending: true });

  if (error) {
    console.error("[platform] could not load sign-up requests", error.message);
  }

  const rows = (requests ?? []) as SignupRequestRow[];
  const institutions = rows.filter((row) => row.kind === "institution");
  const claims = rows.filter((row) => row.kind !== "institution");

  const institutionIds = [
    ...new Set(claims.map((row) => row.institution_id).filter(Boolean) as string[]),
  ];
  const names =
    institutionIds.length > 0
      ? await supabase.from("institutions").select("id, name").in("id", institutionIds)
      : { data: [], error: null };
  const nameMap = new Map(
    ((names.data ?? []) as { id: string; name: string }[]).map((row) => [row.id, row.name]),
  );

  const canApproveInstitution = context.capabilities.includes("approve_institutions");

  return (
    <div className="space-y-5">
      <div>
        <p className="text-[0.7rem] font-medium uppercase tracking-[0.16em] text-muted-foreground">
          Platform administration
        </p>
        <h1 className="mt-1 text-2xl font-heading font-semibold tracking-[-0.025em]">Sign-up requests</h1>
        <p className="mt-1 text-sm text-muted-foreground">
                      Institution applications are approved by the super admin. Teaching staff claims
            are matched against the imported roster, non-teaching staff are approved directly,
            and student claims are reviewed by the institution.
        </p>
      </div>

      {params.approved && (
        <p
          role="status"
          className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300"
        >
          Request approved. Any activity was recorded in the institution&apos;s trail.
        </p>
      )}
      {params.rejected && (
        <p
          role="status"
          className="rounded-xl border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground"
        >
          Request rejected. The applicant can see the decision on their onboarding page.
        </p>
      )}
      {params.error && (
        <p
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          {params.error}
        </p>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Institution applications</CardTitle>
          <CardDescription>
            Approving creates the tenant and makes the applicant its institution admin.
            {!canApproveInstitution && " Only a platform super admin can approve these."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {institutions.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">No institution is waiting.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Institution</TableHead>
                  <TableHead>Applicant</TableHead>
                  <TableHead>Submitted</TableHead>
                  <TableHead className="text-right">Decision</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {institutions.map((request) => (
                  <TableRow key={request.id}>
                    <TableCell>
                      <span className="font-medium">{request.institution_name}</span>
                      <span className="mt-0.5 block font-mono text-[0.7rem] text-muted-foreground">
                        {request.institution_slug ?? "slug from name"} ·{" "}
                        {request.institution_type ?? "university"}
                      </span>
                    </TableCell>
                    <TableCell>
                      <span className="text-sm">{request.full_name ?? "Applicant"}</span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        {request.email}
                      </span>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatDateTime(request.created_at)}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-1.5">
                        {canApproveInstitution ? (
                          <>
                            <form action={approveSignupAction}>
                              <input type="hidden" name="requestId" value={request.id} />
                              <Button type="submit" size="sm" className="h-8 gap-1 rounded-lg">
                                <Check className="size-3.5" /> Approve
                              </Button>
                            </form>
                            <form action={rejectSignupAction}>
                              <input type="hidden" name="requestId" value={request.id} />
                              <Button
                                type="submit"
                                size="sm"
                                variant="outline"
                                className="h-8 gap-1 rounded-lg"
                              >
                                <X className="size-3.5" /> Reject
                              </Button>
                            </form>
                          </>
                        ) : (
                          <Badge variant="outline">Super admin only</Badge>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Roster claims</CardTitle>
          <CardDescription>
            Teaching staff are matched by staff number. Students are matched by matriculation
            or JAMB number. Approving creates the membership.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {claims.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">No claims are waiting.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Kind</TableHead>
                  <TableHead>Institution</TableHead>
                  <TableHead>Identifier</TableHead>
                  <TableHead>Applicant</TableHead>
                  <TableHead className="text-right">Decision</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {claims.map((request) => (
                  <TableRow key={request.id}>
                    <TableCell className="text-xs">{KIND_LABEL[request.kind]}</TableCell>
                    <TableCell className="text-sm">
                      {nameMap.get(request.institution_id ?? "") ?? "Institution"}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {request.identifier}
                      {request.alternate_identifier && (
                        <span className="block text-[0.7rem] text-muted-foreground">
                          JAMB {request.alternate_identifier}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {request.full_name ?? "Applicant"}
                      <span className="block">{request.email}</span>
                      {request.kind === "staff" && request.staff_type && (
                        <span className="block">
                          {request.staff_type === "teaching"
                            ? "Teaching staff"
                            : "Non-teaching staff"}
                        </span>
                      )}
                      {request.kind === "student" && request.programme && (
                        <span className="block">Programme {request.programme}</span>
                      )}
                      {request.kind === "student" && request.level != null && (
                        <span className="block">Level {request.level}</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-1.5">
                        <form action={approveSignupAction}>
                          <input type="hidden" name="requestId" value={request.id} />
                          <Button type="submit" size="sm" className="h-8 gap-1 rounded-lg">
                            <Check className="size-3.5" /> Approve
                          </Button>
                        </form>
                        <form action={rejectSignupAction}>
                          <input type="hidden" name="requestId" value={request.id} />
                          <Button
                            type="submit"
                            size="sm"
                            variant="outline"
                            className="h-8 gap-1 rounded-lg"
                          >
                            <X className="size-3.5" /> Reject
                          </Button>
                        </form>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
