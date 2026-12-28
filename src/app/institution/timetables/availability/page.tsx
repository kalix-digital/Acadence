import type { Metadata } from "next";
import Link from "next/link";
import { archiveLecturerAvailabilityAction } from "@/app/institution/timetables/actions";
import { LecturerAvailabilityForm } from "@/components/timetables/forms";
import { TimetablesBackLink, TimetablesNav, TimetableFlash } from "@/components/timetables/shell";
import { TimetableTable } from "@/components/timetables/ui";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { requireTimetableAccess } from "@/lib/timetables/access";
import { weekdayLabel } from "@/lib/timetables/constants";
import {
  getLecturerAvailability,
  listLecturerAvailability,
  timetableLookups,
} from "@/lib/timetables/data";

export const metadata: Metadata = { title: "Lecturer availability" };

const selectClass =
  "h-8 rounded-lg border border-input bg-transparent px-2 text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30";

export default async function LecturerAvailabilityPage({
  searchParams,
}: {
  searchParams: Promise<{
    semester?: string;
    lecturer?: string;
    edit?: string;
    updated?: string;
    error?: string;
  }>;
}) {
  const context = await requireTimetableAccess();
  const institutionId = context.membership.institutionId;

  if (!institutionId) {
    return <p className="text-sm text-muted-foreground">No active institution is selected.</p>;
  }

  const params = await searchParams;
  const lookups = await timetableLookups(institutionId);
  const semesterId = params.semester ?? lookups.semesters[0]?.id;

  const [windows, editing] = await Promise.all([
    listLecturerAvailability(institutionId, {
      semesterId,
      lecturerId: params.lecturer,
    }),
    params.edit ? getLecturerAvailability(institutionId, params.edit) : Promise.resolve(null),
  ]);

  const lecturerOptions = lookups.lecturers.map((lecturer) => ({
    value: lecturer.id,
    label: `${lecturer.name} (${lecturer.staffNumber})`,
  }));
  const semesterOptions = lookups.semesters.map((semester) => ({
    value: semester.id,
    label: `${semester.sessionName} · ${semester.name}`,
  }));

  return (
    <div className="space-y-5">
      <div>
        <TimetablesBackLink />
        <h1 className="mt-2 text-2xl font-heading font-semibold tracking-[-0.025em]">Lecturer availability</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Weekly windows per lecturer per semester. Conflict detection treats an entry outside them
          as a hard conflict, and suggested slots stay inside them.
        </p>
      </div>

      <TimetablesNav current="availability" />
      <TimetableFlash updated={params.updated} error={params.error} />

      {lookups.semesters.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
          No semesters yet.
        </p>
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle>{editing ? "Edit availability window" : "Add availability window"}</CardTitle>
              <CardDescription>
                Windows of one lecturer may not overlap on the same day. Several windows per day
                are fine as long as they are apart or back to back.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <LecturerAvailabilityForm
                record={editing as unknown as Record<string, unknown> | null}
                lecturers={lecturerOptions}
                semesters={semesterOptions}
                defaultSemesterId={semesterId}
              />
              {editing && (
                <Link
                  href={`/institution/timetables/availability?semester=${semesterId ?? ""}`}
                  className="mt-3 inline-block text-xs text-muted-foreground hover:text-foreground"
                >
                  Cancel editing
                </Link>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Windows</CardTitle>
              <CardDescription>
                {windows.length} window{windows.length === 1 ? "" : "s"} for this semester.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <form className="flex flex-wrap items-end gap-2">
                <select name="semester" defaultValue={semesterId ?? ""} className={selectClass}>
                  {lookups.semesters.map((semester) => (
                    <option key={semester.id} value={semester.id}>
                      {semester.sessionName} · {semester.name}
                    </option>
                  ))}
                </select>
                <select name="lecturer" defaultValue={params.lecturer ?? ""} className={selectClass}>
                  <option value="">All lecturers</option>
                  {lookups.lecturers.map((lecturer) => (
                    <option key={lecturer.id} value={lecturer.id}>
                      {lecturer.name} ({lecturer.staffNumber})
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="h-8 rounded-lg border border-border/70 px-2.5 text-xs text-muted-foreground hover:text-foreground"
                >
                  Apply
                </button>
              </form>

              <TimetableTable
                columns={["Lecturer", "Weekday", "Window", "Status"]}
                empty="No availability windows for this filter."
                rows={windows.map((window) => ({
                  id: window.id,
                  cells: [
                    <span key="lecturer" className="font-medium">
                      {window.lecturerName}
                    </span>,
                    <span key="day" className="text-xs">
                      {weekdayLabel(window.day_of_week)}
                    </span>,
                    <span key="window" className="text-xs tabular-nums">
                      {window.opens_at.slice(0, 5)}–{window.closes_at.slice(0, 5)}
                    </span>,
                    <span key="status" className="text-xs text-muted-foreground">
                      {window.archived_at ? "Archived" : "Active"}
                      <span className="mt-0.5 block">
                        {window.sessionName} · {window.semesterName}
                      </span>
                    </span>,
                  ],
                  actions: (
                    <>
                      <Link
                        href={`/institution/timetables/availability?semester=${window.semester_id}&edit=${window.id}`}
                        className="rounded-lg border border-border/70 px-2 py-1 text-xs text-muted-foreground hover:text-foreground"
                      >
                        Edit
                      </Link>
                      <form action={archiveLecturerAvailabilityAction}>
                        <input type="hidden" name="id" value={window.id} />
                        <input
                          type="hidden"
                          name="archived"
                          value={window.archived_at ? "0" : "1"}
                        />
                        <button
                          type="submit"
                          className="rounded-lg border border-border/70 px-2 py-1 text-xs text-muted-foreground hover:text-foreground"
                        >
                          {window.archived_at ? "Restore" : "Archive"}
                        </button>
                      </form>
                    </>
                  ),
                }))}
              />
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
