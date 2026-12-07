import { createClient } from "@/lib/supabase/server";
import type {
  InstitutionSettingsRow,
  LecturerWorkloadRow,
  WorkloadLimitRow,
  WorkloadSubmissionRow,
} from "@/types/database";
import {
  buildWorkloadRows,
  summariseWorkload,
  teachingCalendar,
  type WorkloadHoliday,
  type WorkloadLecturer,
  type WorkloadRow,
  type WorkloadSummary,
} from "@/lib/workloads/calc";

function fail(scope: string, message: string): never {
  console.error(`[workloads] ${scope}`, message);
  throw new Error(`Could not load ${scope}. ${message}`);
}

export type WorkloadSemesterOption = {
  id: string;
  name: string;
  sessionId: string;
  sessionName: string;
  teaching_starts_on: string;
  teaching_ends_on: string;
  working_days: number[];
};

export type WorkloadLookups = {
  semesters: WorkloadSemesterOption[];
  faculties: { id: string; name: string; code: string }[];
  departments: { id: string; name: string; code: string; facultyId: string | null }[];
  lecturers: WorkloadLecturer[];
  settings: InstitutionSettingsRow | null;
  limits: WorkloadLimitRow[];
  canReview: boolean;
};

/**
 * Options and settings for the workload screens. Lecturers are loaded with
 * their department and faculty so a limit can be resolved without another
 * query per row.
 */
export async function workloadLookups(institutionId: string): Promise<WorkloadLookups> {
  const supabase = await createClient();

  const [semesters, sessions, faculties, departments, lecturers, settings, limits, review] =
    await Promise.all([
      supabase
        .from("semesters")
        .select("id, name, session_id, teaching_starts_on, teaching_ends_on")
        .eq("institution_id", institutionId)
        .is("archived_at", null)
        .order("teaching_starts_on", { ascending: false }),
      supabase.from("academic_sessions").select("id, name").eq("institution_id", institutionId),
      supabase
        .from("faculties")
        .select("id, name, code")
        .eq("institution_id", institutionId)
        .is("archived_at", null)
        .order("name"),
      supabase
        .from("departments")
        .select("id, name, code, faculty_id")
        .eq("institution_id", institutionId)
        .is("archived_at", null)
        .order("name"),
      supabase
        .from("lecturers")
        .select("id, title, first_name, last_name, staff_number, department_id, status")
        .eq("institution_id", institutionId)
        .is("archived_at", null)
        .order("last_name"),
      supabase
        .from("institution_settings")
        .select("*")
        .eq("institution_id", institutionId)
        .maybeSingle(),
      supabase.from("workload_limits").select("*").eq("institution_id", institutionId),
      supabase.rpc("auth_can_review_workload", { p_institution: institutionId }),
    ]);

  for (const [scope, outcome] of [
    ["semesters", semesters],
    ["academic sessions", sessions],
    ["faculties", faculties],
    ["departments", departments],
    ["lecturers", lecturers],
    ["institution settings", settings],
    ["workload limits", limits],
    ["workload reviewer permission", review],
  ] as const) {
    if (outcome.error) fail(scope, outcome.error.message);
  }

  const sessionNames = new Map(
    ((sessions.data ?? []) as { id: string; name: string }[]).map((row) => [row.id, row.name]),
  );

  const departmentRows = (departments.data ?? []) as {
    id: string;
    name: string;
    code: string;
    faculty_id: string | null;
  }[];
  const departmentById = new Map(departmentRows.map((row) => [row.id, row]));

  const settingsRow = (settings.data ?? null) as InstitutionSettingsRow | null;

  return {
    semesters: (
      (semesters.data ?? []) as {
        id: string;
        name: string;
        session_id: string;
        teaching_starts_on: string;
        teaching_ends_on: string;
      }[]
    ).map((row) => ({
      id: row.id,
      name: row.name,
      sessionId: row.session_id,
      sessionName: sessionNames.get(row.session_id) ?? "Session",
      teaching_starts_on: row.teaching_starts_on,
      teaching_ends_on: row.teaching_ends_on,
      working_days: settingsRow?.working_days ?? [1, 2, 3, 4, 5],
    })),
    faculties: (faculties.data ?? []) as WorkloadLookups["faculties"],
    departments: departmentRows.map((row) => ({
      id: row.id,
      name: row.name,
      code: row.code,
      facultyId: row.faculty_id,
    })),
    lecturers: (
      (lecturers.data ?? []) as {
        id: string;
        title: string | null;
        first_name: string;
        last_name: string;
        staff_number: string;
        department_id: string;
        status: string;
      }[]
    )
      .filter((row) => row.status === "active")
      .map((row) => ({
        id: row.id,
        name: [row.title, `${row.first_name} ${row.last_name}`.trim()]
          .filter(Boolean)
          .join(" "),
        staffNumber: row.staff_number,
        departmentId: row.department_id,
        departmentName: departmentById.get(row.department_id)?.name ?? "Department",
        facultyId: departmentById.get(row.department_id)?.faculty_id ?? null,
      })),
    settings: settingsRow,
    limits: (limits.data ?? []) as WorkloadLimitRow[],
    canReview: review.data === true,
  };
}

async function loadHolidays(
  institutionId: string,
  semester: WorkloadSemesterOption,
): Promise<WorkloadHoliday[]> {
  const supabase = await createClient();
  const outcome = await supabase
    .from("calendar_events")
    .select("starts_on, ends_on, semester_id, session_id")
    .eq("institution_id", institutionId)
    .eq("kind", "holiday");

  if (outcome.error) fail("holidays", outcome.error.message);

  return (
    (outcome.data ?? []) as {
      starts_on: string;
      ends_on: string;
      semester_id: string | null;
      session_id: string;
    }[]
  )
    .filter(
      (event) =>
        event.semester_id === semester.id ||
        (event.semester_id === null && event.session_id === semester.sessionId),
    )
    .map((event) => ({ starts_on: event.starts_on, ends_on: event.ends_on }));
}

async function publishedEntries(institutionId: string, semesterId: string) {
  const supabase = await createClient();
  const version = await supabase
    .from("timetable_versions")
    .select("id, version_no, published_at")
    .eq("institution_id", institutionId)
    .eq("semester_id", semesterId)
    .eq("status", "published")
    .maybeSingle();

  if (version.error) fail("published version", version.error.message);
  if (!version.data) return { version: null, entries: [] };

  const entries = await supabase
    .from("timetable_entries")
    .select("lecturer_id, day_of_week, starts_at, ends_at")
    .eq("version_id", (version.data as { id: string }).id);

  if (entries.error) fail("published entries", entries.error.message);

  return {
    version: version.data as { id: string; version_no: number; published_at: string },
    entries: (entries.data ?? []) as {
      lecturer_id: string | null;
      day_of_week: number;
      starts_at: string;
      ends_at: string;
    }[],
  };
}

export type DepartmentWorkload = {
  semester: WorkloadSemesterOption;
  department: { id: string; name: string; code: string; facultyId: string | null };
  rows: WorkloadRow[];
  summary: WorkloadSummary;
  teachingWeeks: number;
  submission: WorkloadSubmissionRow | null;
  publishedVersion: { version_no: number; published_at: string } | null;
  storedRows: LecturerWorkloadRow[];
  limits: WorkloadLimitRow[];
  institutionDefault: number;
};

/**
 * The workload report for one department and semester, computed from the live
 * published version (OQ-054). Stored non-teaching hours and limits are merged
 * in, so the page always shows what submission would record.
 */
export async function departmentWorkload(
  institutionId: string,
  semesterId: string,
  departmentId: string,
  knownLookups?: WorkloadLookups,
): Promise<DepartmentWorkload | null> {
  const lookups = knownLookups ?? (await workloadLookups(institutionId));
  const semester = lookups.semesters.find((row) => row.id === semesterId);
  const department = lookups.departments.find((row) => row.id === departmentId);
  if (!semester || !department) return null;

  const supabase = await createClient();
  const [holidays, published, stored, submission] = await Promise.all([
    loadHolidays(institutionId, semester),
    publishedEntries(institutionId, semesterId),
    supabase
      .from("lecturer_workloads")
      .select("*")
      .eq("institution_id", institutionId)
      .eq("semester_id", semesterId)
      .eq("department_id", departmentId),
    supabase
      .from("workload_submissions")
      .select("*")
      .eq("institution_id", institutionId)
      .eq("semester_id", semesterId)
      .eq("department_id", departmentId)
      .maybeSingle(),
  ]);

  if (stored.error) fail("stored workload", stored.error.message);
  if (submission.error) fail("workload submission", submission.error.message);

  const institutionDefault = lookups.settings?.default_max_contact_hours ?? 20;
  const departmentLecturers = lookups.lecturers.filter(
    (lecturer) => lecturer.departmentId === departmentId,
  );

  const rows = buildWorkloadRows({
    lecturers: departmentLecturers,
    entries: published.entries,
    rows: (stored.data ?? []) as LecturerWorkloadRow[],
    limits: lookups.limits,
    institutionDefault,
    semester,
    holidays,
  });

  return {
    semester,
    department,
    rows,
    summary: summariseWorkload(rows),
    teachingWeeks: teachingCalendar(semester, holidays).teachingWeeks,
    submission: (submission.data ?? null) as WorkloadSubmissionRow | null,
    publishedVersion: published.version
      ? { version_no: published.version.version_no, published_at: published.version.published_at }
      : null,
    storedRows: (stored.data ?? []) as LecturerWorkloadRow[],
    limits: lookups.limits,
    institutionDefault,
  };
}

export type LecturerWorkloadView = {
  semester: WorkloadSemesterOption;
  lecturer: WorkloadLecturer;
  row: WorkloadRow | null;
  submission: WorkloadSubmissionRow | null;
  publishedVersion: { version_no: number; published_at: string } | null;
};

/** A lecturer's own figures, reachable only through their linked record. */
export async function lecturerWorkloadView(
  institutionId: string,
  semesterId: string,
  userId: string,
): Promise<LecturerWorkloadView | null> {
  const lookups = await workloadLookups(institutionId);
  const semester = lookups.semesters.find((row) => row.id === semesterId);
  if (!semester) return null;

  const supabase = await createClient();
  const lecturerOutcome = await supabase
    .from("lecturers")
    .select("id")
    .eq("institution_id", institutionId)
    .eq("user_id", userId)
    .maybeSingle();

  if (lecturerOutcome.error) fail("lecturer record", lecturerOutcome.error.message);
  if (!lecturerOutcome.data) return null;

  const lecturerId = (lecturerOutcome.data as { id: string }).id;
  const lecturer = lookups.lecturers.find((row) => row.id === lecturerId);
  if (!lecturer) return null;

  const [holidays, published, stored, submission] = await Promise.all([
    loadHolidays(institutionId, semester),
    publishedEntries(institutionId, semesterId),
    supabase
      .from("lecturer_workloads")
      .select("*")
      .eq("institution_id", institutionId)
      .eq("semester_id", semesterId)
      .eq("lecturer_id", lecturerId)
      .maybeSingle(),
    supabase
      .from("workload_submissions")
      .select("*")
      .eq("institution_id", institutionId)
      .eq("semester_id", semesterId)
      .eq("department_id", lecturer.departmentId)
      .maybeSingle(),
  ]);

  if (stored.error) fail("stored workload", stored.error.message);
  if (submission.error) fail("workload submission", submission.error.message);

  const rows = buildWorkloadRows({
    lecturers: [lecturer],
    entries: published.entries,
    rows: stored.data ? [stored.data as LecturerWorkloadRow] : [],
    limits: lookups.limits,
    institutionDefault: lookups.settings?.default_max_contact_hours ?? 20,
    semester,
    holidays,
  });

  return {
    semester,
    lecturer,
    row: rows[0] ?? null,
    submission: (submission.data ?? null) as WorkloadSubmissionRow | null,
    publishedVersion: published.version
      ? { version_no: published.version.version_no, published_at: published.version.published_at }
      : null,
  };
}
