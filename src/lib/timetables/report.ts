import { teachingWeeks } from "@/lib/academics/calendar";
import { createClient } from "@/lib/supabase/server";
import { resolveLimitFor, type WorkloadLimit } from "@/lib/workloads/calc";
import type {
  CalendarEventRow,
  SemesterRow,
  TimetableChangeRequestRow,
  TimetableVersionRow,
} from "@/types/database";
import {
  buildConflictReport,
  type ConflictContext,
  type ConflictEntry,
  type ConflictReport,
  type TimetableWeek,
} from "@/lib/timetables/conflicts";
import type { TimetableDraftRow } from "@/types/database";
import {
  conflictLookups,
  draftEntries,
  getChangeRequest,
  getDraft,
  getDraftEntry,
  getVersion,
  liveVersion,
  offeringsForSemester,
  timetableLookups,
  versionEntries,
} from "@/lib/timetables/data";

type SemesterOption = Awaited<ReturnType<typeof timetableLookups>>["semesters"][number];

export type DraftConflicts = {
  draft: TimetableDraftRow;
  semester: SemesterOption;
  context: ConflictContext;
  report: ConflictReport;
};

export type ChangeRequestConflicts = {
  request: TimetableChangeRequestRow;
  /** The live version the request was scored against; approval pins this. */
  versionId: string;
  semester: SemesterOption;
  context: ConflictContext;
  report: ConflictReport;
};

const FALLBACK_SETTINGS: ConflictContext["settings"] = {
  working_days: [1, 2, 3, 4, 5],
  day_starts_at: "08:00:00",
  day_ends_at: "18:00:00",
  allow_teaching_in_exams: false,
  default_max_contact_hours: 20,
  suitability_is_hard: false,
  workload_is_hard: false,
};

async function calendarWeeks(institutionId: string, sessionId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("calendar_events")
    .select("title, kind, starts_on, ends_on, semester_id, archived_at")
    .eq("institution_id", institutionId)
    .eq("session_id", sessionId);
  if (error) {
    console.error("[timetables] calendar events", error.message);
    return [] as Pick<
      CalendarEventRow,
      "title" | "kind" | "starts_on" | "ends_on" | "semester_id" | "archived_at"
    >[];
  }
  return (data ?? []) as Pick<
    CalendarEventRow,
    "title" | "kind" | "starts_on" | "ends_on" | "semester_id" | "archived_at"
  >[];
}

type ReportBase = {
  semester: SemesterOption;
  lookups: Awaited<ReturnType<typeof timetableLookups>>;
  offerings: Awaited<ReturnType<typeof offeringsForSemester>>;
  conflict: Awaited<ReturnType<typeof conflictLookups>>;
  weeks: TimetableWeek[];
  settings: ConflictContext["settings"];
  lecturerLimits: ConflictContext["lecturerLimits"];
};

/** Everything a report needs that does not depend on the candidate rows. */
async function reportBase(institutionId: string, semesterId: string): Promise<ReportBase | null> {
  const lookups = await timetableLookups(institutionId);
  const semester = lookups.semesters.find((row) => row.id === semesterId);
  if (!semester) return null;

  const supabase = await createClient();
  const [offerings, conflict, events, limitRows, lecturerRows] = await Promise.all([
    offeringsForSemester(institutionId, semesterId),
    conflictLookups(institutionId, semesterId),
    calendarWeeks(institutionId, semester.sessionId),
    supabase
      .from("workload_limits")
      .select("faculty_id, lecturer_id, max_contact_hours")
      .eq("institution_id", institutionId),
    supabase
      .from("lecturers")
      .select("id, department_id")
      .eq("institution_id", institutionId),
  ]);

  if (limitRows.error) {
    console.error("[timetables] workload limits", limitRows.error.message);
  }
  if (lecturerRows.error) {
    console.error("[timetables] lecturer departments", lecturerRows.error.message);
  }

  const settings = lookups.settings
    ? {
        working_days: lookups.settings.working_days,
        day_starts_at: lookups.settings.day_starts_at,
        day_ends_at: lookups.settings.day_ends_at,
        allow_teaching_in_exams: lookups.settings.allow_teaching_in_exams,
        default_max_contact_hours: lookups.settings.default_max_contact_hours,
        suitability_is_hard: lookups.settings.suitability_is_hard ?? false,
        workload_is_hard: lookups.settings.workload_is_hard ?? false,
      }
    : FALLBACK_SETTINGS;

  const weeks = teachingWeeks(
    {
      teaching_starts_on: semester.teachingStartsOn,
      teaching_ends_on: semester.teachingEndsOn,
    },
    events,
  ).map((week) => ({
    startsOn: week.startsOn,
    endsOn: week.endsOn,
    holiday: week.holiday,
  }));

  // Workload conflicts use the same resolved limits as the workload report
  // (Phase 9), so a faculty or lecturer override changes both surfaces.
  const facultyOfDepartment = new Map(lookups.departments.map((row) => [row.id, row.facultyId]));
  const lecturerLimits = (
    (lecturerRows.data ?? []) as { id: string; department_id: string }[]
  ).map((lecturer) => ({
    lecturer_id: lecturer.id,
    max_contact_hours: resolveLimitFor(
      lecturer.id,
      facultyOfDepartment.get(lecturer.department_id) ?? null,
      (limitRows.data ?? []) as WorkloadLimit[],
      settings.default_max_contact_hours,
    ),
  }));

  return { semester, lookups, offerings, conflict, weeks, settings, lecturerLimits };
}

function contextFrom(base: ReportBase, entries: ConflictEntry[]): ConflictContext {
  return {
    entries,
    weeks: base.weeks,
    rooms: base.conflict.rooms,
    offerings: base.offerings.map((offering) => ({
      id: offering.id,
      course_id: offering.courseId,
      expected_size: offering.expectedSize,
      archived_at: offering.archivedAt,
    })),
    courses: base.conflict.courses,
    roomFeatures: base.conflict.roomFeatures,
    lecturers: base.lookups.lecturers.map((lecturer) => ({
      id: lecturer.id,
      name: lecturer.name,
      archived_at: null,
    })),
    groups: base.lookups.groups.map((group) => ({
      id: group.id,
      name: group.name,
      code: group.code,
    })),
    lecturerAvailability: base.conflict.lecturerAvailability,
    roomAvailability: base.conflict.roomAvailability,
    lecturerLimits: base.lecturerLimits,
    settings: base.settings,
    semester: {
      exam_starts_on: base.semester.examStartsOn,
      exam_ends_on: base.semester.examEndsOn,
    },
  };
}

type DecoratedEntry = Awaited<ReturnType<typeof draftEntries>>[number];

function toEntry(row: DecoratedEntry): ConflictEntry {
  return {
    id: row.id,
    label: row.offeringLabel,
    offering_id: row.offering_id,
    lecturer_id: row.lecturer_id,
    room_id: row.room_id,
    group_id: row.group_id,
    day_of_week: row.day_of_week,
    starts_at: row.starts_at,
    ends_at: row.ends_at,
  };
}

/**
 * Loads the exact timetable that publishing would produce — the draft's rows
 * plus the live rows outside its scope — and scores it (FR-CONF-007).
 *
 * The engine is pure, so the same function serves the draft page and the
 * publish action, and a stale client can never publish something it did not
 * have checked here.
 */
export async function loadDraftConflicts(
  institutionId: string,
  draftId: string,
): Promise<DraftConflicts | null> {
  const draft = await getDraft(institutionId, draftId);
  if (!draft) return null;

  const base = await reportBase(institutionId, draft.semester_id);
  if (!base) return null;

  const [draftRows, live] = await Promise.all([
    draftEntries(institutionId, draft.id),
    liveVersion(institutionId, draft.semester_id),
  ]);

  const liveRows = live ? await versionEntries(institutionId, live.id) : [];
  const facultyOf = new Map(base.lookups.departments.map((row) => [row.id, row.facultyId]));

  // Publishing replaces the draft's scope and carries everything else.
  const carried = liveRows.filter((row) => {
    if (draft.department_id) return row.department_id !== draft.department_id;
    if (draft.faculty_id) {
      return !row.department_id || facultyOf.get(row.department_id) !== draft.faculty_id;
    }
    return false;
  });

  const context = contextFrom(base, [...carried, ...draftRows].map(toEntry));

  return { draft, semester: base.semester, context, report: buildConflictReport(context) };
}

/**
 * Scores the timetable an approved change request would publish: the live
 * version's rows carried whole, with the request's proposal applied to the one
 * entry it names. This mirrors `review_timetable_change_request`, which copies
 * the live version for that department, applies the proposal and publishes, so
 * the approval is checked against exactly what it would write (FR-CONF-007).
 */
export async function loadChangeRequestConflicts(
  institutionId: string,
  requestId: string,
): Promise<ChangeRequestConflicts | null> {
  const request = await getChangeRequest(institutionId, requestId);
  if (!request || request.status !== "pending") return null;

  const entry = await getDraftEntry(institutionId, request.entry_id);
  if (!entry || !entry.version_id) return null;

  const version = await getVersion(institutionId, entry.version_id);
  if (!version || version.status !== "published") return null;

  // Approval refuses a request whose entry is no longer in the live version;
  // do not score something that can never be applied.
  const live = await liveVersion(institutionId, version.semester_id);
  if (!live || live.id !== version.id) return null;

  const base = await reportBase(institutionId, version.semester_id);
  if (!base) return null;

  const liveRows = await versionEntries(institutionId, version.id);
  const proposed = request.proposed ?? {};
  const text = (value: unknown) => (typeof value === "string" && value.trim() ? value : null);
  const day = Number(proposed.day_of_week);
  const proposedDay = Number.isInteger(day) && day >= 1 && day <= 7 ? day : null;

  const applied = {
    day_of_week: proposedDay ?? entry.day_of_week,
    starts_at: text(proposed.starts_at) ?? entry.starts_at,
    ends_at: text(proposed.ends_at) ?? entry.ends_at,
    room_id: text(proposed.room_id) ?? entry.room_id,
    lecturer_id: text(proposed.lecturer_id) ?? entry.lecturer_id,
  };

  const context = contextFrom(
    base,
    liveRows.map((row) => toEntry(row.id === entry.id ? { ...row, ...applied } : row)),
  );

  return {
    request,
    versionId: version.id,
    semester: base.semester,
    context,
    report: buildConflictReport(context),
  };
}

/** Reads the immutable report snapshot stored at publication (FR-CONF-010). */
export function versionConflictReport(version: TimetableVersionRow): ConflictReport | null {
  const stored = version.validation_report;
  if (!stored || typeof stored !== "object") return null;
  const candidate = stored as Partial<ConflictReport>;
  if (!Array.isArray(candidate.conflicts)) return null;
  return candidate as ConflictReport;
}

export function semesterFor(
  semester: SemesterOption,
): Pick<SemesterRow, "teaching_starts_on" | "teaching_ends_on" | "exam_starts_on" | "exam_ends_on"> {
  return {
    teaching_starts_on: semester.teachingStartsOn,
    teaching_ends_on: semester.teachingEndsOn,
    exam_starts_on: semester.examStartsOn,
    exam_ends_on: semester.examEndsOn,
  };
}
