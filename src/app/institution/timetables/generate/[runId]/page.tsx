import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ArrowLeft, CheckCircle2, Clock } from "lucide-react";
import { GenerationMonitor } from "@/components/timetables/generation";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { requireTimetableAccess } from "@/lib/timetables/access";
import { loadSchedulingRun, runResultSummary } from "@/lib/scheduling/data";
import type { SchedulingInput } from "@/lib/scheduling/engine";

export const metadata: Metadata = { title: "Generation run" };

function hours(minutes: number | undefined) {
  if (!minutes) return "0 h";
  return `${Math.round((minutes / 60) * 10) / 10} h`;
}

const CRITERIA = [
  { key: "spread", label: "Sessions spread across days", weight: "35%" },
  { key: "gaps", label: "Few gaps in a group's day", weight: "25%" },
  { key: "compactDays", label: "Compact lecturer days", weight: "20%" },
  { key: "roomFit", label: "Right-sized rooms", weight: "20%" },
] as const;

export default async function GenerationRunPage({
  params,
}: {
  params: Promise<{ runId: string }>;
}) {
  const context = await requireTimetableAccess();
  const institutionId = context.membership.institutionId;
  if (!institutionId) {
    return <p className="text-sm text-muted-foreground">No active institution is selected.</p>;
  }

  const { runId } = await params;
  const run = await loadSchedulingRun(institutionId, runId);
  if (!run) notFound();

  const input = run.input as unknown as SchedulingInput;
  const summary = runResultSummary(run);
  const score = summary.score;
  const stats = summary.stats;
  const running = run.status === "running" || run.status === "queued";

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <Link
          href="/institution/timetables/generate"
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" /> Timetable generation
        </Link>
        <h1 className="text-2xl font-heading font-semibold tracking-[-0.025em]">
          Generation run #{run.id.slice(0, 8)}
        </h1>
        <p className="text-sm text-muted-foreground">
          {Array.isArray(input.offerings) ? input.offerings.length : 0} offerings ·{" "}
          {summary.stats?.offeringCount ?? 0} in the snapshot · seed {run.seed} · engine{" "}
          {run.engine_version}
        </p>
      </div>

      {running ? (
        <>
          <GenerationMonitor
            runId={run.id}
            initial={{ status: "running", progress: run.progress }}
          />
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="size-4" /> Snapshot
              </CardTitle>
              <CardDescription>
                The run keeps this input, so the same seed can produce the same plan again.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-2 text-xs text-muted-foreground sm:grid-cols-2 lg:grid-cols-4">
              <span>{input.offerings?.length ?? 0} offerings</span>
              <span>{input.rooms?.length ?? 0} rooms</span>
              <span>{input.fixed?.length ?? 0} fixed entries copied</span>
              <span>{input.existing?.length ?? 0} published entries kept outside the scope</span>
            </CardContent>
          </Card>
        </>
      ) : null}

      {run.status === "cancelled" ? (
        <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-700 dark:text-amber-300">
          This run was cancelled at {run.progress}%. No draft was written. Start a new run when
          you are ready.
        </p>
      ) : null}

      {run.status === "failed" ? (
        <p className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          Generation failed: {run.error ?? "Unknown error."}
        </p>
      ) : null}

      {run.status === "completed" ? (
        <>
          <div className="grid gap-4 lg:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CheckCircle2 className="size-4 text-emerald-500" /> Draft written
                </CardTitle>
                <CardDescription>
                  A new draft in this scope. Nothing has been published.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <p className="text-3xl font-semibold tabular-nums">
                  {typeof score?.total === "number" ? score.total : "—"}
                  <span className="ml-1 text-xs font-normal text-muted-foreground">/ 100</span>
                </p>
                <p className="text-xs text-muted-foreground">
                  {stats?.blocks ?? 0} entries · {stats?.placedOfferings ?? 0} of{" "}
                  {stats?.offeringCount ?? 0} offerings placed · {hours(stats?.scheduledMinutes)}{" "}
                  scheduled of {hours(stats?.demandedMinutes)} demanded
                </p>
                {run.draft_id ? (
                  <Link
                    href={`/institution/timetables/drafts/${run.draft_id}`}
                    className="inline-flex rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground"
                  >
                    Open generated draft
                  </Link>
                ) : null}
              </CardContent>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Soft score</CardTitle>
                <CardDescription>
                  Soft criteria only change this score; they never make a placement infeasible.
                  Weights are fixed for now and recorded here.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {CRITERIA.map((criterion) => {
                  const value = score?.breakdown?.[criterion.key];
                  const percent = typeof value === "number" ? Math.max(0, Math.min(100, value)) : 0;
                  return (
                    <div key={criterion.key} className="space-y-1">
                      <div className="flex items-baseline justify-between text-xs">
                        <span>
                          {criterion.label}{" "}
                          <span className="text-muted-foreground">({criterion.weight})</span>
                        </span>
                        <span className="tabular-nums text-muted-foreground">
                          {typeof value === "number" ? value : "—"}
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                        <div className="h-full rounded-full bg-primary" style={{ width: `${percent}%` }} />
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          </div>

          {run.unplaced.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
                  <AlertTriangle className="size-4" /> {run.unplaced.length} offering
                  {run.unplaced.length === 1 ? "" : "s"} could not be placed
                </CardTitle>
                <CardDescription>
                  The draft is partial. Publishing stays blocked until every offering below has
                  at least one entry, whether by changing the constraints and generating again or
                  by adding the slot by hand.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {run.unplaced.map((offering) => (
                  <div
                    key={offering.offering_id}
                    className="rounded-lg border border-border/70 px-3 py-2"
                  >
                    <p className="text-sm font-medium">{offering.label}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{offering.reason}</p>
                    <ul className="mt-1 list-disc space-y-0.5 pl-5 text-xs text-muted-foreground">
                      {offering.blocking.map((reason) => (
                        <li key={reason}>{reason}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : (
            <p className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
              Every offering in scope was placed. The draft still runs through the Phase 7
              conflict report when you publish it, and it never publishes automatically.
            </p>
          )}

          <p className="text-xs text-muted-foreground">
            Completed {run.completed_at ? new Date(run.completed_at).toLocaleString() : "—"}
            {typeof run.duration_ms === "number"
              ? ` · ${Math.max(1, Math.round(run.duration_ms / 1000))} s`
              : ""}{" "}
            · the run record is read-only.
          </p>
        </>
      ) : null}
    </div>
  );
}
