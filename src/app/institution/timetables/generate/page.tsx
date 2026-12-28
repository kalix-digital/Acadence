import type { Metadata } from "next";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import { startGenerationAction } from "@/app/institution/timetables/generate/actions";
import { TimetablesNav, TimetableFlash } from "@/components/timetables/shell";
import { TimetableTable } from "@/components/timetables/ui";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { requireTimetableAccess } from "@/lib/timetables/access";
import { timetableLookups } from "@/lib/timetables/data";
import { listSchedulingRuns, runResultSummary } from "@/lib/scheduling/data";

export const metadata: Metadata = { title: "Timetable generation" };

const selectClass =
  "h-9 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30";

const STATUS_STYLES: Record<string, string> = {
  queued: "border-border/70 bg-muted/40 text-muted-foreground",
  running: "border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300",
  completed: "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  failed: "border-destructive/40 bg-destructive/10 text-destructive",
  cancelled: "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300",
};

function RunStatus({ status }: { status: string }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium capitalize ${
        STATUS_STYLES[status] ?? STATUS_STYLES.queued
      }`}
    >
      {status}
    </span>
  );
}

export default async function GeneratePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; semester?: string }>;
}) {
  const context = await requireTimetableAccess();
  const institutionId = context.membership.institutionId;
  if (!institutionId) {
    return <p className="text-sm text-muted-foreground">No active institution is selected.</p>;
  }

  const params = await searchParams;
  const lookups = await timetableLookups(institutionId);
  const semesterId = params.semester ?? lookups.semesters[0]?.id;
  const runs = await listSchedulingRuns(institutionId, semesterId);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-heading font-semibold tracking-[-0.025em]">Timetable generation</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Generate a draft from the semester&apos;s offerings, rooms, availability and fixed
          entries. Hard constraints are never broken; an offering that cannot be placed is
          reported with its blocking constraints and holds the draft back from publishing.
        </p>
      </div>

      <TimetablesNav current="generate" />
      <TimetableFlash error={params.error} />

      {lookups.semesters.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
          Create a semester in academic administration first. Generation always belongs to one
          semester.
        </p>
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="size-4 text-primary" /> Generate a draft
              </CardTitle>
              <CardDescription>
                Weekly demand comes from the lead lecturer&apos;s contact hours, else the course
                units, split into sessions of at most two hours. Each linked student group gets
                its own entry with the lead lecturer.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form action={startGenerationAction} className="grid gap-3 sm:grid-cols-3">
                <label className="space-y-1.5 text-xs">
                  <span className="font-medium text-muted-foreground">Semester</span>
                  <select name="semesterId" defaultValue={semesterId ?? ""} className={selectClass}>
                    {lookups.semesters.map((semester) => (
                      <option key={semester.id} value={semester.id}>
                        {semester.sessionName} · {semester.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1.5 text-xs">
                  <span className="font-medium text-muted-foreground">Department (optional)</span>
                  <select name="departmentId" defaultValue="none" className={selectClass}>
                    <option value="none">All departments I manage</option>
                    {lookups.departments.map((department) => (
                      <option key={department.id} value={department.id}>
                        {department.code} · {department.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1.5 text-xs">
                  <span className="font-medium text-muted-foreground">Faculty (optional)</span>
                  <select name="facultyId" defaultValue="none" className={selectClass}>
                    <option value="none">Not a faculty scope</option>
                    {lookups.faculties.map((faculty) => (
                      <option key={faculty.id} value={faculty.id}>
                        {faculty.code} · {faculty.name}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="sm:col-span-3 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-muted-foreground">
                    Choose a department <em>or</em> a faculty. Leave both as they are for a
                    whole-institution draft, which only institution administrators can publish.
                  </p>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
                  >
                    <Sparkles className="size-4" /> Start generation
                  </button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Recent runs</CardTitle>
              <CardDescription>
                Every run keeps its input snapshot, seed and result, so a plan can be inspected
                and reproduced. A completed run stays read-only.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <TimetableTable
                columns={["Run", "Scope", "Status", "Progress", "Result", "Started"]}
                empty="No generation runs for this semester yet."
                rows={runs.map((run) => {
                  const summary = runResultSummary(run);
                  const score = summary.score?.total;
                  return {
                    id: run.id,
                    cells: [
                      <span key="run">
                        <Link
                          href={`/institution/timetables/generate/${run.id}`}
                          className="font-medium hover:underline"
                        >
                          #{run.id.slice(0, 8)}
                        </Link>
                        <span className="mt-0.5 block text-xs text-muted-foreground">
                          {run.semesterName} · seed {run.seed}
                        </span>
                      </span>,
                      <span key="scope" className="text-xs">
                        {run.scopeName}
                      </span>,
                      <RunStatus key="status" status={run.status} />,
                      <span key="progress" className="text-xs tabular-nums">
                        {run.progress}%
                      </span>,
                      <span key="result" className="text-xs">
                        {run.status === "completed" ? (
                          <>
                            {summary.stats?.blocks ?? 0} entries
                            {typeof score === "number" ? ` · score ${score}` : ""}
                            {run.unplaced.length > 0 ? (
                              <span className="mt-0.5 block text-amber-600 dark:text-amber-400">
                                {run.unplaced.length} unplaced
                              </span>
                            ) : null}
                          </>
                        ) : run.status === "failed" ? (
                          <span className="text-destructive">{run.error ?? "Failed"}</span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </span>,
                      <span key="started" className="text-xs text-muted-foreground">
                        {new Date(run.created_at).toLocaleString()}
                      </span>,
                    ],
                  };
                })}
              />
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
