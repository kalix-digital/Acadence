import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import {
  reviewWorkloadAction,
  saveNonTeachingHoursAction,
  saveWorkloadLimitAction,
  submitWorkloadAction,
} from "@/app/institution/workloads/actions";
import { Badge } from "@/components/ui/badge";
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
import { requireCapability } from "@/lib/auth/require";
import { formatDate, formatDateTime } from "@/lib/format";
import { departmentWorkload, workloadLookups } from "@/lib/workloads/data";
import type { WorkloadBand } from "@/lib/workloads/calc";
import type { WorkloadStatus } from "@/types/database";

export const metadata: Metadata = { title: "Lecturer workload" };

const selectClass =
  "h-8 rounded-lg border border-input bg-transparent px-2 text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30";
const inputClass =
  "h-8 w-20 rounded-lg border border-input bg-transparent px-2 text-xs tabular-nums outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30";

const MESSAGES: Record<string, string> = {
  saved: "Non-teaching hours saved.",
  submitted: "Workload submitted. An Institution Admin reviews it next.",
  approved: "Workload approved and recorded.",
  rejected: "Workload sent back with your reason.",
  "limit-saved": "Workload limit saved.",
};

const STATUS_LABELS: Record<WorkloadStatus, string> = {
  draft: "Draft",
  submitted: "Awaiting approval",
  approved: "Approved",
  rejected: "Sent back",
};

const BAND_LABELS: Record<WorkloadBand, string> = {
  within: "Within limit",
  approaching: "Approaching",
  over: "Over limit",
};

function bandVariant(band: WorkloadBand) {
  return band === "over" ? "destructive" : band === "approaching" ? "outline" : "secondary";
}

function hours(value: number) {
  return `${value.toFixed(1)} h`;
}

export default async function WorkloadsPage({
  searchParams,
}: {
  searchParams: Promise<{
    semester?: string;
    department?: string;
    updated?: string;
    error?: string;
  }>;
}) {
  const context = await requireCapability("manage_workload");
  const institutionId = context.membership.institutionId;

  if (!institutionId) {
    return <p className="text-sm text-muted-foreground">No active institution is selected.</p>;
  }

  const params = await searchParams;
  const lookups = await workloadLookups(institutionId);
  const semesterId = params.semester ?? lookups.semesters[0]?.id;
  const departmentId = params.department ?? lookups.departments[0]?.id;

  const workload =
    semesterId && departmentId
      ? await departmentWorkload(institutionId, semesterId, departmentId, lookups)
      : null;

  const status: WorkloadStatus = workload?.submission?.status ?? "draft";
  const locked = status === "submitted" || status === "approved";
  const canSubmit = status === "draft" || status === "rejected";

  const departmentLecturers = lookups.lecturers.filter(
    (lecturer) => lecturer.departmentId === departmentId,
  );
  const faculty = lookups.faculties.find((row) => row.id === workload?.department.facultyId);
  const facultyLimit = lookups.limits.find(
    (row) => row.faculty_id === workload?.department.facultyId && row.lecturer_id === null,
  );
  const lecturerLimits = lookups.limits.filter(
    (row) =>
      row.lecturer_id !== null &&
      departmentLecturers.some((lecturer) => lecturer.id === row.lecturer_id),
  );

  return (
    <div className="space-y-5">
      <div>
        <Link
          href="/institution"
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" /> Dashboard
        </Link>
        <h1 className="mt-2 text-2xl font-heading font-semibold tracking-[-0.025em]">Lecturer workload</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          Contact hours are derived from the live published timetable: every weekly entry counts
          once for each teaching occurrence of its weekday, with holiday dates removed. Add
          non-teaching load, review the figures, then submit the department&apos;s workload for
          approval.
        </p>
      </div>

      {params.updated && MESSAGES[params.updated] && (
        <p
          role="status"
          className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300"
        >
          {MESSAGES[params.updated]}
        </p>
      )}
      {params.error && (
        <p
          role="alert"
          className="whitespace-pre-line rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          {params.error}
        </p>
      )}

      {lookups.semesters.length === 0 || lookups.departments.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
          Add a semester and a department before recording workload.
        </p>
      ) : (
        <>
          <form className="flex flex-wrap items-end gap-2">
            <label className="space-y-1 text-xs text-muted-foreground">
              <span className="block">Semester</span>
              <select name="semester" defaultValue={semesterId} className={selectClass}>
                {lookups.semesters.map((semester) => (
                  <option key={semester.id} value={semester.id}>
                    {semester.sessionName} · {semester.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-xs text-muted-foreground">
              <span className="block">Department</span>
              <select name="department" defaultValue={departmentId} className={selectClass}>
                {lookups.departments.map((department) => (
                  <option key={department.id} value={department.id}>
                    {department.code} · {department.name}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="submit"
              className="h-8 rounded-lg border border-border/70 px-2.5 text-xs text-muted-foreground hover:text-foreground"
            >
              Show
            </button>
          </form>

          {!workload ? (
            <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
              That semester or department is not available.
            </p>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <Badge variant={status === "approved" ? "default" : "secondary"}>
                  {STATUS_LABELS[status]}
                </Badge>
                <span>
                  {workload.rows.length} lecturer{workload.rows.length === 1 ? "" : "s"} ·{" "}
                  {workload.teachingWeeks} teaching week
                  {workload.teachingWeeks === 1 ? "" : "s"}
                </span>
                {workload.publishedVersion ? (
                  <span>
                    Based on the live version (v{workload.publishedVersion.version_no}, published{" "}
                    {formatDate(workload.publishedVersion.published_at)})
                  </span>
                ) : (
                  <span className="text-amber-700 dark:text-amber-300">
                    No published timetable for this semester, so contact hours are zero.
                  </span>
                )}
              </div>

              {workload.submission?.status === "rejected" && workload.submission.review_note && (
                <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
                  Sent back: {workload.submission.review_note}
                </p>
              )}
              {workload.submission?.status === "approved" && (
                <p className="rounded-xl border border-border/70 px-3 py-2 text-xs text-muted-foreground">
                  Approved{" "}
                  {workload.submission.reviewed_at
                    ? formatDateTime(workload.submission.reviewed_at)
                    : ""}
                  . These figures are fixed; a later timetable change does not rewrite them.
                </p>
              )}

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  { label: "Lecturers", value: String(workload.summary.lecturers) },
                  { label: "Contact hours", value: hours(workload.summary.contactHours) },
                  {
                    label: "Non-teaching",
                    value: hours(workload.summary.nonTeachingHours),
                  },
                  { label: "Total load", value: hours(workload.summary.totalHours) },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-xl border border-border/70 bg-card px-4 py-3"
                  >
                    <p className="text-xs text-muted-foreground">{stat.label}</p>
                    <p className="mt-1 text-xl font-semibold tabular-nums">{stat.value}</p>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="text-muted-foreground">
                  {workload.summary.over} over limit · {workload.summary.approaching} approaching
                  (90% or more)
                </span>
                {canSubmit && (
                  <form action={submitWorkloadAction} className="ml-auto">
                    <input type="hidden" name="semesterId" value={workload.semester.id} />
                    <input type="hidden" name="departmentId" value={workload.department.id} />
                    <button
                      type="submit"
                      className="h-8 rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                    >
                      Submit for approval
                    </button>
                  </form>
                )}
              </div>

              <Card>
                <CardHeader>
                  <CardTitle>{workload.department.name}</CardTitle>
                  <CardDescription>
                    {locked
                      ? "The record is locked while it awaits approval or after approval."
                      : "Enter non-teaching hours per lecturer, then submit the department."}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {workload.rows.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
                      No active lecturers in this department.
                    </p>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Lecturer</TableHead>
                          <TableHead>Contact</TableHead>
                          <TableHead>Non-teaching</TableHead>
                          <TableHead>Total</TableHead>
                          <TableHead>Limit</TableHead>
                          <TableHead>Utilisation</TableHead>
                          <TableHead>Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {workload.rows.map((row) => (
                          <TableRow key={row.lecturerId}>
                            <TableCell className="align-top">
                              <span className="text-sm font-medium">{row.lecturerName}</span>
                              <span className="mt-0.5 block text-xs text-muted-foreground">
                                {row.staffNumber}
                              </span>
                            </TableCell>
                            <TableCell className="align-top text-sm tabular-nums">
                              {hours(row.contactHours)}
                            </TableCell>
                            <TableCell className="align-top">
                              {locked ? (
                                <span className="text-sm tabular-nums">
                                  {hours(row.nonTeachingHours)}
                                </span>
                              ) : (
                                <form
                                  action={saveNonTeachingHoursAction}
                                  className="flex items-center gap-1"
                                >
                                  <input
                                    type="hidden"
                                    name="semesterId"
                                    value={workload.semester.id}
                                  />
                                  <input
                                    type="hidden"
                                    name="departmentId"
                                    value={workload.department.id}
                                  />
                                  <input type="hidden" name="lecturerId" value={row.lecturerId} />
                                  <input
                                    type="number"
                                    name="nonTeachingHours"
                                    min={0}
                                    max={400}
                                    step={0.5}
                                    defaultValue={row.nonTeachingHours}
                                    aria-label={`Non-teaching hours for ${row.lecturerName}`}
                                    className={inputClass}
                                  />
                                  <button
                                    type="submit"
                                    className="rounded-lg border border-border/70 px-2 py-1 text-xs text-muted-foreground hover:text-foreground"
                                  >
                                    Save
                                  </button>
                                </form>
                              )}
                            </TableCell>
                            <TableCell className="align-top text-sm tabular-nums">
                              {hours(row.totalHours)}
                            </TableCell>
                            <TableCell className="align-top text-sm tabular-nums">
                              {hours(row.limitHours)}
                            </TableCell>
                            <TableCell className="align-top text-sm tabular-nums">
                              {row.utilisation.toFixed(1)}%
                            </TableCell>
                            <TableCell className="align-top">
                              <Badge variant={bandVariant(row.band)} className="text-[0.6rem]">
                                {BAND_LABELS[row.band]}
                              </Badge>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>

              {status === "submitted" && lookups.canReview && (
                <Card>
                  <CardHeader>
                    <CardTitle>Review submission</CardTitle>
                    <CardDescription>
                      Approving records these figures. Sending back requires a reason the
                      department can act on.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <form action={reviewWorkloadAction} className="space-y-3">
                      <input type="hidden" name="semesterId" value={workload.semester.id} />
                      <input type="hidden" name="departmentId" value={workload.department.id} />
                      <textarea
                        name="note"
                        rows={3}
                        placeholder="Reason (required when sending back)"
                        className="w-full rounded-lg border border-input bg-transparent px-2.5 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
                      />
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="submit"
                          name="decision"
                          value="approve"
                          className="h-8 rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                        >
                          Approve workload
                        </button>
                        <button
                          type="submit"
                          name="decision"
                          value="reject"
                          className="h-8 rounded-lg border border-destructive/40 px-3 text-xs text-destructive hover:bg-destructive/10"
                        >
                          Send back
                        </button>
                      </div>
                    </form>
                  </CardContent>
                </Card>
              )}

              {status === "submitted" && !lookups.canReview && (
                <p className="rounded-xl border border-border/70 px-3 py-2 text-xs text-muted-foreground">
                  Awaiting approval by an Institution Admin. The record is read-only meanwhile.
                </p>
              )}

              <Card>
                <CardHeader>
                  <CardTitle>Limits</CardTitle>
                  <CardDescription>
                    The most specific limit applies: a lecturer&apos;s own limit, then their
                    faculty&apos;s, then the institution default. Leave the value empty to remove an
                    override.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="rounded-xl border border-border/70 px-3 py-2 text-xs text-muted-foreground">
                    Institution default:{" "}
                    <span className="font-medium text-foreground">
                      {hours(workload.institutionDefault)}
                    </span>{" "}
                    of weekly contact. Change it in{" "}
                    <Link href="/institution/settings" className="underline hover:text-foreground">
                      institution settings
                    </Link>
                    .
                  </div>

                  <form
                    action={saveWorkloadLimitAction}
                    className="flex flex-wrap items-end gap-2 rounded-xl border border-border/70 px-3 py-3"
                  >
                    <input type="hidden" name="semesterId" value={workload.semester.id} />
                    <input type="hidden" name="departmentId" value={workload.department.id} />
                    <input type="hidden" name="scope" value="faculty" />
                    <input type="hidden" name="targetId" value={faculty?.id ?? ""} />
                    <div className="text-xs">
                      <p className="font-medium">
                        Faculty default{faculty ? ` · ${faculty.name}` : ""}
                      </p>
                      <p className="text-muted-foreground">
                        {faculty
                          ? facultyLimit
                            ? `Currently ${hours(facultyLimit.max_contact_hours)}`
                            : "No override; the institution default applies."
                          : "This department has no faculty, so only lecturer limits apply."}
                      </p>
                    </div>
                    <input
                      type="number"
                      name="maxHours"
                      min={0.5}
                      max={60}
                      step={0.5}
                      defaultValue={facultyLimit?.max_contact_hours ?? ""}
                      disabled={!faculty}
                      aria-label="Faculty contact-hour limit"
                      className={inputClass}
                    />
                    <button
                      type="submit"
                      disabled={!faculty}
                      className="h-8 rounded-lg border border-border/70 px-2.5 text-xs text-muted-foreground hover:text-foreground disabled:opacity-50"
                    >
                      Save
                    </button>
                  </form>

                  <form
                    action={saveWorkloadLimitAction}
                    className="flex flex-wrap items-end gap-2 rounded-xl border border-border/70 px-3 py-3"
                  >
                    <input type="hidden" name="semesterId" value={workload.semester.id} />
                    <input type="hidden" name="departmentId" value={workload.department.id} />
                    <input type="hidden" name="scope" value="lecturer" />
                    <label className="space-y-1 text-xs">
                      <span className="block font-medium">Lecturer override</span>
                      <select name="targetId" className={selectClass}>
                        {workload.rows.map((row) => {
                          const existing = lecturerLimits.find(
                            (limit) => limit.lecturer_id === row.lecturerId,
                          );
                          return (
                            <option key={row.lecturerId} value={row.lecturerId}>
                              {row.lecturerName}
                              {existing ? ` (${hours(existing.max_contact_hours)})` : ""}
                            </option>
                          );
                        })}
                      </select>
                    </label>
                    <input
                      type="number"
                      name="maxHours"
                      min={0.5}
                      max={60}
                      step={0.5}
                      placeholder="Hours"
                      aria-label="Lecturer contact-hour limit"
                      className={inputClass}
                    />
                    <button
                      type="submit"
                      className="h-8 rounded-lg border border-border/70 px-2.5 text-xs text-muted-foreground hover:text-foreground"
                    >
                      Save
                    </button>
                  </form>

                  {lecturerLimits.length > 0 && (
                    <ul className="space-y-1 text-xs text-muted-foreground">
                      {lecturerLimits.map((limit) => {
                        const lecturer = departmentLecturers.find(
                          (row) => row.id === limit.lecturer_id,
                        );
                        return (
                          <li key={limit.id} className="flex items-center gap-2">
                            <span className="text-foreground">{lecturer?.name ?? "Lecturer"}</span>
                            <span>{hours(limit.max_contact_hours)}</span>
                            <form action={saveWorkloadLimitAction}>
                              <input
                                type="hidden"
                                name="semesterId"
                                value={workload.semester.id}
                              />
                              <input
                                type="hidden"
                                name="departmentId"
                                value={workload.department.id}
                              />
                              <input type="hidden" name="scope" value="lecturer" />
                              <input type="hidden" name="targetId" value={limit.lecturer_id ?? ""} />
                              <input type="hidden" name="maxHours" value="" />
                              <button
                                type="submit"
                                className="text-xs underline hover:text-foreground"
                              >
                                Remove
                              </button>
                            </form>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </CardContent>
              </Card>
            </>
          )}
        </>
      )}
    </div>
  );
}
