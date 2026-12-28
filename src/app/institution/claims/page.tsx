import type { Metadata } from "next";
import { Check, X } from "lucide-react";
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
import { approveClaimAction, rejectClaimAction } from "@/app/institution/claims/actions";
import { requireCapability } from "@/lib/auth/require";
import { formatDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { SignupRequestRow } from "@/types/database";

export const metadata: Metadata = { title: "Sign-up claims" };

export default async function InstitutionClaimsPage({
  searchParams,
}: {
  searchParams: Promise<{ approved?: string; rejected?: string; error?: string }>;
}) {
  const context = await requireCapability("manage_signups");
  const params = await searchParams;
  const institutionId = context.membership.institutionId;

  if (!institutionId) {
    return <p className="text-sm text-muted-foreground">No active institution is selected.</p>;
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("signup_requests")
    .select("*")
    .eq("institution_id", institutionId)
    .eq("status", "pending")
    .order("created_at", { ascending: true });

  if (error) {
    console.error("[claims] could not load claims", error.message);
  }

  const rows = (data ?? []) as SignupRequestRow[];

  return (
    <div className="space-y-5">
      <div>
        <p className="text-[0.7rem] font-medium uppercase tracking-[0.16em] text-muted-foreground">
          People
        </p>
        <h1 className="mt-1 text-2xl font-heading font-semibold tracking-[-0.025em]">Sign-up claims</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Staff and students who signed up with an identifier. Teaching staff claims must
          match the lecturer roster; non-teaching staff and student claims are reviewed
          by the institution.
        </p>
      </div>

      {params.approved && (
        <p
          role="status"
          className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300"
        >
          Claim approved. The account is now linked to its roster record.
        </p>
      )}
      {params.rejected && (
        <p
          role="status"
          className="rounded-xl border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground"
        >
          Claim rejected. The applicant sees the decision on their onboarding page.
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
          <CardTitle>Pending claims</CardTitle>
          <CardDescription>
            Teaching staff claims need a matching roster record. Non-teaching staff are
            approved to the staff role without a teaching roster record.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {rows.length === 0 ? (
            <p className="py-6 text-sm text-muted-foreground">No claim is waiting.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Kind</TableHead>
                  <TableHead>Identifier</TableHead>
                  <TableHead>Applicant</TableHead>
                  <TableHead>Submitted</TableHead>
                  <TableHead className="text-right">Decision</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((claim) => (
                  <TableRow key={claim.id}>
                    <TableCell className="text-xs capitalize">{claim.kind}</TableCell>
                    <TableCell className="font-mono text-xs">
                      {claim.identifier}
                      {claim.alternate_identifier && (
                        <span className="block text-[0.7rem] text-muted-foreground">
                          JAMB {claim.alternate_identifier}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <span className="text-sm">{claim.full_name ?? "Applicant"}</span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        {claim.email}
                        {claim.kind === "staff" && claim.staff_type && (
                          <span className="block">
                            {claim.staff_type === "teaching"
                              ? "Teaching staff"
                              : "Non-teaching staff"}
                          </span>
                        )}
                        {claim.kind === "student" && claim.programme && (
                          <span className="block">Programme {claim.programme}</span>
                        )}
                        {claim.kind === "student" && claim.level != null && (
                          <span className="block">Level {claim.level}</span>
                        )}
                      </span>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatDateTime(claim.created_at)}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-1.5">
                        <form action={approveClaimAction}>
                          <input type="hidden" name="requestId" value={claim.id} />
                          <Button type="submit" size="sm" className="h-8 gap-1 rounded-lg">
                            <Check className="size-3.5" /> Approve
                          </Button>
                        </form>
                        <form action={rejectClaimAction}>
                          <input type="hidden" name="requestId" value={claim.id} />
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
