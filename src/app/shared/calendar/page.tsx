import type { Metadata } from "next";
import { CalendarDays, CircleAlert } from "lucide-react";
import { FeedPanel } from "@/components/calendar/feed-panel";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { teachingWeeks, countTeachingWeeks } from "@/lib/academics/calendar";
import { requireMember } from "@/lib/auth/require";
import { formatDate, formatDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { CalendarEventKind } from "@/types/database";

export const metadata: Metadata = { title: "Academic calendar" };

const selectClass =
  "h-8 rounded-lg border border-input bg-transparent px-2 text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30";

const KIND_LABELS: Record<CalendarEventKind, string> = {
  holiday: "Holiday",
  registration: "Registration",
  teaching: "Teaching",
  examination: "Examination",
  deadline: "Deadline",
  event: "Event",
};

type SemesterRow = {
  id: string;
  name: string;
  session_id: string;
  teaching_starts_on: string;
  teaching_ends_on: string;
  exam_starts_on: string | null;
  exam_ends_on: string | null;
};

type EventRow = {
  id: string;
  semester_id: string | null;
  title: string;
  description: string | null;
  kind: CalendarEventKind;
  starts_on: string;
  ends_on: string;
};

/**
 * Phase 10 · the calendar every signed-in member can read. Editing stays on
 * `/institution/academics/calendar`, behind `manage_academics` and the
 * institution setup rule.
 */
export default async function SharedCalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ semester?: string; feed?: string; revoked?: string; error?: string }>;
}) {
  const context = await requireMember();
  const institutionId = context.membership.institutionId;
  const params = await searchParams;

  if (!institutionId) {
    return <p className="text-sm text-muted-foreground">No active institution is selected.</p>;
  }

  const supabase = await createClient();

  const [semestersOutcome, sessionsOutcome, institutionOutcome, feedOutcome] = await Promise.all([
    supabase
      .from("semesters")
      .select(
        "id, name, session_id, teaching_starts_on, teaching_ends_on, exam_starts_on, exam_ends_on",
      )
      .eq("institution_id", institutionId)
      .is("archived_at", null)
      .order("teaching_starts_on", { ascending: false }),
    supabase.from("academic_sessions").select("id, name").eq("institution_id", institutionId),
    supabase.from("institutions").select("timezone").eq("id", institutionId).maybeSingle(),
    supabase
      .from("calendar_feed_tokens")
      .select("created_at, last_used_at")
      .eq("institution_id", institutionId)
      .is("revoked_at", null)
      .limit(1)
      .maybeSingle(),
  ]);

  for (const [scope, outcome] of [
    ["semesters", semestersOutcome],
    ["academic sessions", sessionsOutcome],
    ["feed link", feedOutcome],
  ] as const) {
    if (outcome.error) console.error(`[shared calendar] ${scope}`, outcome.error.message);
  }

  const semesters = (semestersOutcome.data ?? []) as unknown as SemesterRow[];
  const sessionNames = new Map(
    ((sessionsOutcome.data ?? []) as unknown as { id: string; name: string }[]).map((row) => [
      row.id,
      row.name,
    ]),
  );

  const semesterId = params.semester ?? semesters[0]?.id;
  const semester = semesters.find((row) => row.id === semesterId) ?? null;
  const timeZone =
    ((institutionOutcome.data as { timezone: string | null } | null)?.timezone ?? "UTC");

  const eventsOutcome = semester
    ? await supabase
        .from("calendar_events")
        .select("id, semester_id, title, description, kind, starts_on, ends_on")
        .eq("institution_id", institutionId)
        .eq("session_id", semester.session_id)
        .is("archived_at", null)
        .order("starts_on")
    : { data: [], error: null };

  if ("error" in eventsOutcome && eventsOutcome.error) {
    console.error("[shared calendar] events", eventsOutcome.error.message);
  }

  const events = ((eventsOutcome.data ?? []) as unknown as EventRow[]).filter(
    (row) => row.semester_id === null || row.semester_id === semester?.id,
  );

  const weeks = semester
    ? teachingWeeks(
        {
          teaching_starts_on: semester.teaching_starts_on,
          teaching_ends_on: semester.teaching_ends_on,
        },
        events.map((row) => ({
          title: row.title,
          kind: row.kind,
          starts_on: row.starts_on,
          ends_on: row.ends_on,
          semester_id: row.semester_id,
          archived_at: null,
        })),
      )
    : [];
  const teachingCount = countTeachingWeeks(weeks);

  const feed = feedOutcome.data as { created_at: string; last_used_at: string | null } | null;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-heading font-semibold tracking-[-0.025em]">Academic calendar</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Session dates, holidays, deadlines and examination weeks for{" "}
          {context.institution?.name ?? "your institution"}. Times in your feed follow{" "}
          {timeZone.replace("_", " ")}.
        </p>
      </div>

      {params.revoked === "1" && (
        <p className="rounded-xl border border-chart-2/30 bg-chart-2/10 px-3 py-2 text-sm text-chart-2">
          Feed link revoked. Any calendar app using it stops updating.
        </p>
      )}
      {params.error && (
        <p className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          <CircleAlert className="size-4" />
          {params.error === "revoke"
            ? "The feed link could not be revoked. Try again."
            : "The feed link could not be created. Try again."}
        </p>
      )}

      {semesters.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
          No academic session is set up yet.
        </p>
      ) : (
        <>
          <form className="flex flex-wrap items-center gap-2">
            <select name="semester" defaultValue={semesterId} className={selectClass}>
              {semesters.map((row) => (
                <option key={row.id} value={row.id}>
                  {sessionNames.get(row.session_id) ?? "Session"} · {row.name}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="h-8 rounded-lg border border-border/70 px-2.5 text-xs text-muted-foreground hover:text-foreground"
            >
              Show
            </button>
            <span className="text-xs text-muted-foreground">
              {teachingCount} teaching week{teachingCount === 1 ? "" : "s"}
              {semester ? ` · teaching ${formatDate(semester.teaching_starts_on)} to ${formatDate(semester.teaching_ends_on)}` : ""}
            </span>
          </form>

          <FeedPanel
            url={params.feed ?? null}
            active={Boolean(feed)}
            createdAt={feed ? formatDateTime(feed.created_at) : null}
            lastUsedAt={feed?.last_used_at ? formatDateTime(feed.last_used_at) : null}
            semester={semesterId}
          />

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CalendarDays className="size-4 text-primary" />
                  Dates
                </CardTitle>
                <CardDescription>
                  Holidays and examination weeks change your feed and the teaching-week count.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {events.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No calendar events for this semester.</p>
                ) : (
                  <ul className="divide-y divide-border/70">
                    {events.map((event) => (
                      <li key={event.id} className="space-y-1 py-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="outline">{KIND_LABELS[event.kind]}</Badge>
                          <span className="text-sm font-medium">{event.title}</span>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {event.starts_on === event.ends_on
                            ? formatDate(event.starts_on)
                            : `${formatDate(event.starts_on)} to ${formatDate(event.ends_on)}`}
                          {event.semester_id ? " · this semester" : " · whole session"}
                        </p>
                        {event.description && (
                          <p className="text-xs text-muted-foreground">{event.description}</p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Teaching weeks</CardTitle>
                <CardDescription>
                  Derived from the semester window and the holidays above. Nothing is stored.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {weeks.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No teaching window for this semester.</p>
                ) : (
                  <ul className="divide-y divide-border/70">
                    {weeks.map((week) => (
                      <li
                        key={week.index}
                        className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
                      >
                        <span className="font-medium tabular-nums">Week {week.index}</span>
                        <span className="text-xs text-muted-foreground">
                          {formatDate(week.startsOn)} to {formatDate(week.endsOn)}
                        </span>
                        {week.holiday ? (
                          <Badge variant="outline" className="border-chart-5/40 text-chart-5">
                            {week.holiday}
                          </Badge>
                        ) : (
                          <span className="text-xs text-muted-foreground">Teaching</span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
