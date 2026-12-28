import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { requireCapability } from "@/lib/auth/require";
import { lecturerWorkloadView, workloadLookups } from "@/lib/workloads/data";
import type { WorkloadStatus } from "@/types/database";

export const metadata: Metadata = { title: "My workload" };

const selectClass =
  "h-8 rounded-lg border border-input bg-transparent px-2 text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30";

const STATUS_LABELS: Record<WorkloadStatus, string> = {
  draft: "Draft",
  submitted: "Awaiting approval",
  approved: "Approved",
  rejected: "Sent back",
};

export default async function LecturerWorkloadPage({
  searchParams,
}: {
  searchParams: Promise<{ semester?: string }>;
}) {
  const context = await requireCapability("view_own_workload");
  const institutionId = context.membership.institutionId;

  if (!institutionId) {
    return <p className="text-sm text-muted-foreground">No active institution is selected.</p>;
  }

  const params = await searchParams;
  const lookups = await workloadLookups(institutionId);
  const semesterId = params.semester ?? lookups.semesters[0]?.id;
  const view = semesterId
    ? await lecturerWorkloadView(institutionId, semesterId, context.user.id)
    : null;

  const status: WorkloadStatus = view?.submission?.status ?? "draft";

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <Link
          href="/lecturer/timetable"
          className="text-xs text-muted-foreground transition-colors hover:text-foreground"
        >
          ← My timetable
        </Link>
        <h1 className="mt-2 text-2xl font-heading font-semibold tracking-[-0.025em]">My workload</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Contact hours come from the semester&apos;s live published timetable. Non-teaching load
          is entered by your department and is fixed once the workload is approved.
        </p>
      </div>

      {lookups.semesters.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
          No semester is open yet.
        </p>
      ) : (
        <>
          <form className="flex flex-wrap items-center gap-2">
            <select name="semester" defaultValue={semesterId} className={selectClass}>
              {lookups.semesters.map((semester) => (
                <option key={semester.id} value={semester.id}>
                  {semester.sessionName} · {semester.name}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="h-8 rounded-lg border border-border/70 px-2.5 text-xs text-muted-foreground hover:text-foreground"
            >
              Show
            </button>
          </form>

          {!view ? (
            <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
              Your account is not linked to a lecturer record yet. An administrator links the
              record before your workload can appear.
            </p>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle>{view.lecturer.name}</CardTitle>
                <CardDescription>
                  {view.lecturer.departmentName} ·{" "}
                  {view.semester.sessionName} · {view.semester.name}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={status === "approved" ? "default" : "secondary"}>
                    {STATUS_LABELS[status]}
                  </Badge>
                  {view.submission?.review_note && status === "rejected" && (
                    <span className="text-xs text-amber-700 dark:text-amber-300">
                      {view.submission.review_note}
                    </span>
                  )}
                </div>

                <dl className="grid gap-3 sm:grid-cols-2">
                  {[
                    { label: "Contact hours", value: view.row?.contactHours ?? 0 },
                    { label: "Non-teaching hours", value: view.row?.nonTeachingHours ?? 0 },
                    { label: "Total semester load", value: view.row?.totalHours ?? 0 },
                    { label: "Weekly limit", value: view.row?.limitHours ?? 0 },
                  ].map((stat) => (
                    <div
                      key={stat.label}
                      className="rounded-xl border border-border/70 px-4 py-3"
                    >
                      <dt className="text-xs text-muted-foreground">{stat.label}</dt>
                      <dd className="mt-1 text-xl font-semibold tabular-nums">
                        {stat.value.toFixed(1)} h
                      </dd>
                    </div>
                  ))}
                </dl>

                <p className="text-sm">
                  {view.row
                    ? `${view.row.utilisation.toFixed(1)}% of the limit used`
                    : "No workload figures recorded yet."}
                  {view.row?.band === "over" && (
                    <span className="ml-2 text-destructive">
                      Above the limit by {(view.row.totalHours - view.row.limitHours).toFixed(1)} h
                    </span>
                  )}
                </p>

                {view.publishedVersion ? (
                  <p className="text-xs text-muted-foreground">
                    Contact hours are drawn from live version v
                    {view.publishedVersion.version_no}.
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    This semester has no published timetable, so no contact hours are counted yet.
                  </p>
                )}
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
