import { teachingWeeks } from "@/lib/academics/calendar";
import { buildCalendar, zonedTimeToUtc, type FeedEvent } from "@/lib/calendar/ics";
import { createAdminClient } from "@/lib/supabase/admin";
import type { CalendarEventKind, MembershipRole } from "@/types/database";

export type FeedIdentity = {
  institutionId: string;
  userId: string;
  role: MembershipRole;
  institutionName: string;
  timeZone: string;
  displayName: string;
};

const DAY = 24 * 60 * 60 * 1000;

const KIND_LABELS: Record<CalendarEventKind, string> = {
  holiday: "Holiday",
  registration: "Registration",
  teaching: "Teaching",
  examination: "Examination",
  deadline: "Deadline",
  event: "Event",
};

function iso(date: Date) {
  return date.toISOString().slice(0, 10);
}

/** A stored IANA name, or UTC when the row holds something Intl rejects. */
function safeTimeZone(value: string | null | undefined) {
  if (value) {
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: value }).format(new Date(0));
      return value;
    } catch {
      // fall through
    }
  }
  return "UTC";
}

/**
 * Looks up the account behind a feed token. `anon` may call the database
 * function, but it returns only the owner of a live token, never tenant rows.
 */
export async function resolveFeedToken(token: string): Promise<FeedIdentity | null> {
  const supabase = createAdminClient();
  const { data, error } = await supabase.rpc("resolve_calendar_feed", { p_token: token });

  if (error) {
    console.error("[calendar feed] token lookup failed", error.message);
    return null;
  }

  const row = (data as {
    institution_id: string;
    user_id: string;
    role: MembershipRole;
    institution_name: string;
    timezone: string | null;
    display_name: string;
  }[] | null)?.[0];

  if (!row) return null;

  return {
    institutionId: row.institution_id,
    userId: row.user_id,
    role: row.role,
    institutionName: row.institution_name,
    timeZone: safeTimeZone(row.timezone),
    displayName: row.display_name,
  };
}

type SemesterFeedRow = {
  id: string;
  name: string;
  session_id: string;
  teaching_starts_on: string;
  teaching_ends_on: string;
  exam_starts_on: string | null;
  exam_ends_on: string | null;
};

type EntryFeedRow = {
  id: string;
  offering_id: string | null;
  lecturer_id: string | null;
  room_id: string | null;
  group_id: string | null;
  day_of_week: number;
  starts_at: string;
  ends_at: string;
  is_fixed: boolean;
  notes: string | null;
};

type EventFeedRow = {
  id: string;
  semester_id: string | null;
  title: string;
  description: string | null;
  kind: CalendarEventKind;
  starts_on: string;
  ends_on: string;
};

type NoticeFeedRow = {
  entry_id: string;
  occurrence_date: string;
  status: "holds" | "cancelled";
  message: string | null;
};

type FeedData = {
  entries: EntryFeedRow[];
  events: EventFeedRow[];
  notices: NoticeFeedRow[];
  semester: SemesterFeedRow | null;
  courses: Map<string, { code: string; title: string }>;
  rooms: Map<string, string>;
  lecturers: Map<string, string>;
  groups: Map<string, string>;
};

function personName(row: { title: string | null; first_name: string; last_name: string }) {
  return [row.title, `${row.first_name} ${row.last_name}`.trim()].filter(Boolean).join(" ");
}

/**
 * Reads everything one feed needs. The caller must pass an identity that came
 * from a live token, because this client bypasses RLS.
 */
async function loadFeedData(identity: FeedIdentity): Promise<FeedData> {
  const supabase = createAdminClient();
  const institution = identity.institutionId;

  const [semestersRes, versionsRes] = await Promise.all([
    supabase
      .from("semesters")
      .select("id, name, session_id, teaching_starts_on, teaching_ends_on, exam_starts_on, exam_ends_on")
      .eq("institution_id", institution)
      .is("archived_at", null)
      .order("teaching_starts_on", { ascending: false }),
    supabase
      .from("timetable_versions")
      .select("semester_id")
      .eq("institution_id", institution)
      .eq("status", "published"),
  ]);

  if (semestersRes.error) console.error("[calendar feed] semesters", semestersRes.error.message);
  if (versionsRes.error) console.error("[calendar feed] versions", versionsRes.error.message);

  const semesters = (semestersRes.data ?? []) as unknown as SemesterFeedRow[];
  const publishedSemesters = new Set(
    ((versionsRes.data ?? []) as unknown as { semester_id: string }[]).map((row) => row.semester_id),
  );

  // Who is this feed for? A student follows their groups, a lecturer their own
  // classes. Admins and platform staff have no personal classes, so their feed
  // carries the academic calendar only.
  let groupIds: string[] = [];
  let lecturerId: string | null = null;

  if (identity.role === "student") {
    const student = await supabase
      .from("students")
      .select("id")
      .eq("institution_id", institution)
      .eq("user_id", identity.userId)
      .limit(1)
      .maybeSingle();
    if (student.error) console.error("[calendar feed] student", student.error.message);

    if (student.data?.id) {
      const memberships = await supabase
        .from("student_group_members")
        .select("group_id")
        .eq("institution_id", institution)
        .eq("student_id", student.data.id as string)
        .is("archived_at", null);
      if (memberships.error) console.error("[calendar feed] groups", memberships.error.message);
      groupIds = ((memberships.data ?? []) as unknown as { group_id: string }[]).map((row) => row.group_id);
    }
  } else if (identity.role === "lecturer") {
    const lecturer = await supabase
      .from("lecturers")
      .select("id")
      .eq("institution_id", institution)
      .eq("user_id", identity.userId)
      .limit(1)
      .maybeSingle();
    if (lecturer.error) console.error("[calendar feed] lecturer", lecturer.error.message);
    lecturerId = (lecturer.data?.id as string | undefined) ?? null;
  }

  // Prefer the newest semester that has a published version and something for
  // this person; fall back to the newest published semester, then the newest
  // semester, so an empty feed still shows the calendar.
  let semester: SemesterFeedRow | null = null;
  let entries: EntryFeedRow[] = [];

  for (const candidate of semesters.filter((row) => publishedSemesters.has(row.id))) {
    const version = await supabase
      .from("timetable_versions")
      .select("id")
      .eq("institution_id", institution)
      .eq("semester_id", candidate.id)
      .eq("status", "published")
      .limit(1)
      .maybeSingle();
    if (version.error || !version.data?.id) continue;

    let query = supabase
      .from("timetable_entries")
      .select(
        "id, offering_id, lecturer_id, room_id, group_id, day_of_week, starts_at, ends_at, is_fixed, notes",
      )
      .eq("institution_id", institution)
      .eq("version_id", version.data.id as string);

    if (lecturerId) {
      query = query.eq("lecturer_id", lecturerId);
    } else if (groupIds.length > 0) {
      query = query.in("group_id", groupIds);
    } else {
      query = query.limit(0);
    }

    const outcome = await query.order("day_of_week").order("starts_at");
    if (outcome.error) {
      console.error("[calendar feed] entries", outcome.error.message);
      continue;
    }

    const rows = (outcome.data ?? []) as unknown as EntryFeedRow[];
    if (rows.length > 0) {
      semester = candidate;
      entries = rows;
      break;
    }
  }

  if (!semester) {
    const fallback = semesters.find((row) => publishedSemesters.has(row.id)) ?? semesters[0] ?? null;
    semester = fallback;
  }

  const eventsRes = semester
    ? await supabase
        .from("calendar_events")
        .select("id, semester_id, title, description, kind, starts_on, ends_on")
        .eq("institution_id", institution)
        .eq("session_id", semester.session_id)
        .is("archived_at", null)
        .order("starts_on")
    : { data: [], error: null };

  if (eventsRes.error) console.error("[calendar feed] events", eventsRes.error.message);

  const events = ((eventsRes.data ?? []) as unknown as EventFeedRow[]).filter(
    (row) => row.semester_id === null || row.semester_id === semester?.id,
  );

  const noticesRes =
    entries.length > 0
      ? await supabase
          .from("lecture_notices")
          .select("entry_id, occurrence_date, status, message")
          .eq("institution_id", institution)
          .in("entry_id", entries.map((row) => row.id))
      : { data: [], error: null };

  if (noticesRes.error) console.error("[calendar feed] notices", noticesRes.error.message);

  // Decoration for the event text.
  const offeringIds = [...new Set(entries.map((row) => row.offering_id).filter(Boolean) as string[])];
  const roomIds = [...new Set(entries.map((row) => row.room_id).filter(Boolean) as string[])];
  const lecturerIds = [...new Set(entries.map((row) => row.lecturer_id).filter(Boolean) as string[])];
  const groupIdsUsed = [...new Set(entries.map((row) => row.group_id).filter(Boolean) as string[])];

  const [offerings, courses, rooms, lecturers, groups] = await Promise.all([
    offeringIds.length > 0
      ? supabase.from("course_offerings").select("id, course_id").in("id", offeringIds)
      : Promise.resolve({ data: [], error: null }),
    supabase.from("courses").select("id, code, title").eq("institution_id", institution),
    roomIds.length > 0
      ? supabase.from("rooms").select("id, name").in("id", roomIds)
      : Promise.resolve({ data: [], error: null }),
    lecturerIds.length > 0
      ? supabase.from("lecturers").select("id, title, first_name, last_name").in("id", lecturerIds)
      : Promise.resolve({ data: [], error: null }),
    groupIdsUsed.length > 0
      ? supabase.from("student_groups").select("id, code, name").in("id", groupIdsUsed)
      : Promise.resolve({ data: [], error: null }),
  ]);

  const courseById = new Map(
    ((courses.data ?? []) as unknown as { id: string; code: string; title: string }[]).map((row) => [
      row.id,
      { code: row.code, title: row.title },
    ]),
  );
  const offeringCourse = new Map(
    ((offerings.data ?? []) as unknown as { id: string; course_id: string }[]).map((row) => [
      row.id,
      row.course_id,
    ]),
  );

  return {
    entries,
    events,
    notices: (noticesRes.data ?? []) as unknown as NoticeFeedRow[],
    semester,
    courses: new Map(
      [...offeringCourse.entries()]
        .map(([offeringId, courseId]) => {
          const course = courseById.get(courseId);
          return course ? ([offeringId, course] as const) : null;
        })
        .filter((entry): entry is readonly [string, { code: string; title: string }] => entry !== null),
    ),
    rooms: new Map(
      ((rooms.data ?? []) as unknown as { id: string; name: string }[]).map((row) => [row.id, row.name]),
    ),
    lecturers: new Map(
      (
        (lecturers.data ?? []) as unknown as {
          id: string;
          title: string | null;
          first_name: string;
          last_name: string;
        }[]
      ).map((row) => [row.id, personName(row)]),
    ),
    groups: new Map(
      ((groups.data ?? []) as unknown as { id: string; code: string; name: string }[]).map((row) => [
        row.id,
        `${row.code} · ${row.name}`,
      ]),
    ),
  };
}

function occurrences(data: FeedData, timeZone: string): FeedEvent[] {
  const semester = data.semester;
  if (!semester) return [];

  const noticeKey = (entryId: string, date: string) => `${entryId}|${date}`;
  const notices = new Map(
    data.notices.map((row) => [noticeKey(row.entry_id, row.occurrence_date), row]),
  );

  const weeks = teachingWeeks(
    { teaching_starts_on: semester.teaching_starts_on, teaching_ends_on: semester.teaching_ends_on },
    data.events.map((row) => ({
      title: row.title,
      kind: row.kind,
      starts_on: row.starts_on,
      ends_on: row.ends_on,
      semester_id: row.semester_id,
      archived_at: null,
    })),
  );

  const timed: FeedEvent[] = [];

  for (const entry of data.entries) {
    const course = entry.offering_id ? data.courses.get(entry.offering_id) : undefined;
    const room = entry.room_id ? data.rooms.get(entry.room_id) : null;
    const lecturer = entry.lecturer_id ? data.lecturers.get(entry.lecturer_id) : null;
    const group = entry.group_id ? data.groups.get(entry.group_id) : null;
    const baseSummary = course
      ? `${course.code} · ${course.title}`
      : entry.notes?.trim() || "Class";
    const description = [lecturer, group, entry.notes?.trim()].filter(Boolean).join("\n");

    for (const week of weeks) {
      if (week.holiday) continue;

      const start = new Date(`${week.startsOn}T00:00:00Z`);
      const date = new Date(start.getTime() + (entry.day_of_week - 1) * DAY);
      if (date.getUTCDay() !== entry.day_of_week % 7) continue;

      const day = iso(date);
      if (day < semester.teaching_starts_on || day > semester.teaching_ends_on) continue;
      if (day > week.endsOn) continue;

      const notice = notices.get(noticeKey(entry.id, day));
      if (notice?.status === "cancelled") continue;

      const summary = notice?.status === "holds" ? `[Hold] ${baseSummary}` : baseSummary;
      const body = [description, notice?.message?.trim()].filter(Boolean).join("\n");

      timed.push({
        kind: "timed",
        uid: `${entry.id}-${day}@acadence.edu`,
        start: zonedTimeToUtc(day, entry.starts_at, timeZone),
        end: zonedTimeToUtc(day, entry.ends_at, timeZone),
        summary,
        description: body || null,
        location: room ?? null,
        tentative: notice?.status === "holds",
      });
    }
  }

  return timed;
}

/** The full feed body for one person. */
export async function buildFeed(identity: FeedIdentity): Promise<{ body: string; name: string }> {
  const data = await loadFeedData(identity);
  const semester = data.semester;

  const allDay: FeedEvent[] = data.events.map((row) => ({
    kind: "all-day",
    uid: `${row.id}@acadence.edu`,
    startDate: row.starts_on,
    endDate: row.ends_on,
    summary: `${KIND_LABELS[row.kind]}: ${row.title}`,
    description: row.description,
    categories: [KIND_LABELS[row.kind]],
  }));

  if (semester?.exam_starts_on && semester.exam_ends_on) {
    allDay.push({
      kind: "all-day",
      uid: `exam-${semester.id}@acadence.edu`,
      startDate: semester.exam_starts_on,
      endDate: semester.exam_ends_on,
      summary: "Examination period",
      categories: ["Examination"],
    });
  }

  const name = semester
    ? `${identity.institutionName} · ${semester.name}`
    : `${identity.institutionName} · Academic calendar`;

  const body = buildCalendar({
    name,
    timeZone: identity.timeZone,
    events: [...occurrences(data, identity.timeZone), ...allDay],
  });

  return { body, name };
}
