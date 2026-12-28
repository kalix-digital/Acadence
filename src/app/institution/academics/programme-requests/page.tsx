import type { Metadata } from "next";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireCapability } from "@/lib/auth/require";
import { createClient } from "@/lib/supabase/server";
import type { ProgrammeRequestRow } from "@/types/database";
import { approveProgrammeRequestAction, rejectProgrammeRequestAction } from "./actions";

export const metadata: Metadata = { title: "Programme requests" };
export const dynamic = "force-dynamic";

const selectCls =
  "h-8 rounded-lg border border-input bg-transparent px-2 text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30";

export default async function ProgrammeRequestsPage({
  searchParams,
}: {
  searchParams: Promise<{ approved?: string; rejected?: string; error?: string }>;
}) {
  const context = await requireCapability("manage_academics");
  const institutionId = context.membership.institutionId;
  const params = await searchParams;
  if (!institutionId) {
    return <p className="text-sm text-muted-foreground">No active institution is selected.</p>;
  }

  const supabase = await createClient();
  const [{ data: requests }, { data: departments }] = await Promise.all([
    supabase
      .from("programme_requests")
      .select("*")
      .eq("institution_id", institutionId)
      .eq("status", "pending")
      .order("created_at", { ascending: true }),
    supabase
      .from("departments")
      .select("id, name, code")
      .eq("institution_id", institutionId)
      .is("archived_at", null)
      .order("name"),
  ]);

  const rows = (requests ?? []) as ProgrammeRequestRow[];
  const deptRows = (departments ?? []) as { id: string; name: string; code: string }[];

  return (
    <div className="space-y-5">
      <div>
        <p className="text-[0.7rem] font-medium uppercase tracking-[0.16em] text-muted-foreground">
          Academics
        </p>
        <h1 className="mt-1 text-2xl font-heading font-semibold tracking-[-0.025em]">Programme requests</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Students requested programmes that are not on the list yet. Approving adds the
          programme to the institution and links it to the student.
        </p>
      </div>

      {params.approved && (
        <p className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
          Request approved. The programme is now available.
        </p>
      )}
      {params.rejected && (
        <p className="rounded-xl border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
          Request rejected.
        </p>
      )}
      {params.error && (
        <p className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {params.error}
        </p>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Pending requests</CardTitle>
        </CardHeader>
        <CardContent>
          {rows.length === 0 ? (
            <p className="py-6 text-sm text-muted-foreground">No request is waiting.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead>Submitted</TableHead>
                  <TableHead className="text-right">Decision</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((request) => (
                  <TableRow key={request.id}>
                    <TableCell className="text-sm font-medium">{request.title}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {new Date(request.created_at).toLocaleString()}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-2">
                        <form action={approveProgrammeRequestAction} className="flex items-center gap-1.5">
                          <input type="hidden" name="requestId" value={request.id} />
                          <input type="hidden" name="institutionId" value={institutionId} />
                          <select name="departmentId" required className={selectCls} defaultValue="">
                            <option value="" disabled>
                              Department
                            </option>
                            {deptRows.map((department) => (
                              <option key={department.id} value={department.id}>
                                {department.name} ({department.code})
                              </option>
                            ))}
                          </select>
                          <Button type="submit" size="sm" className="h-8 gap-1 rounded-lg">
                            <Check className="size-3.5" /> Approve
                          </Button>
                        </form>
                        <form action={rejectProgrammeRequestAction}>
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
