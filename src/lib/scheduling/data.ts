import { createClient } from "@/lib/supabase/server";
import type { InstitutionSettingsRow } from "@/types/database";
import {
  weeklyDemandMinutes,
  type SchedulingEntry,
  type SchedulingInput,
  type SchedulingRoom,
} from "@/lib/scheduling/engine";

export type GenerationScope = {
  departmentId: string | null;
  facultyId: string | null;
};

export type GenerationSummary = {
  offerings: number;
  groups: number;
  demandMinutes: number;
  rooms: number;
  lecturers: number;
  fixedEntries: number;
  existingEntries: number;
};

export type GenerationBundle = {
  input: SchedulingInput;
  semester: { id: string; name: string };
  title: string;
  summary: GenerationSummary;
};

const FALLBACK_SETTINGS: SchedulingInput["settings"] = {
  working_days: [1, 2, 3, 4, 5],
  slot_minutes: 60,
  day_starts_at: "08:00:00",
  day_ends_at: "18:00:00",
  default_max_contact_hours: 20,
};

function fail(scope: string, message: string): never {
  console.error(`[scheduling] ${scope}`, message);
  throw new Error(`Could not load ${scope}. ${message}`);
}

type ErrorRow = { error: { message: string } | null };

function check(rows: [string, ErrorRow][]) {
  for (const [scope, outcome] of rows) {
    if (outcome.error) fail(scope, outcome.error.message);
  }
}

function settingsFrom(row: InstitutionSettingsRow | null): SchedulingInput["settings"] {
  if (!row) return FALLBACK_SETTINGS;
  return {
    working_days: row.working_days,
    slot_minutes: row.slot_minutes,
    day_starts_at: row.day_starts_at,
    day_ends_at: row.day_ends_at,
    default_max_contact_hours: row.default_max_contact_hours,
  };
}

function nameOf(row: { title: string | null; first_name: string; last_name: string }) {
  return [row.title, `${row.first_name} ${row.last_name}`.trim()].filter(Boolean).join(" ");
}

/**
 * Builds the engine's full input from the database for one semester and scope
 * (FR-GEN-001). Everything the engine will need is read here, so the run row
 * stores a self-contained snapshot and does not depend on later edits.
 */
export async function loadGenerationInput(
  institutionId: string,
  semesterId: string,
  scope: GenerationScope,
  seed: number,
): Promise<GenerationBundle | null> {
  const supabase = await createClient();

  const semesterOutcome = await supabase
    .from("semesters")
    .select("id, name")
    .eq("institution_id", institutionId)
    .eq("id", semesterId)
    .is("archived_at", null)
    .maybeSingle();
  if (semesterOutcome.error) fail("semester", semesterOutcome.error.message);
  const semester = semesterOutcome.data as { id: string; name: string } | null;
  if (!semester) return null;

  const [
    settingsOutcome,
    offeringsOutcome,
    coursesOutcome,
    departmentsOutcome,
    facultiesOutcome,
    assignmentsOutcome,
    linksOutcome,
    lecturersOutcome,
    groupsOutcome,
    roomsOutcome,
    featuresOutcome,
    roomLinksOutcome,
    roomAvailabilityOutcome,
    lecturerAvailabilityOutcome,
    liveOutcome,
  ] = await Promise.all([
    supabase.from("institution_settings").select("*").eq("institution_id", institutionId).maybeSingle(),
    supabase
      .from("course_offerings")
      .select("id, course_id, expected_size, coordinator_lecturer_id, archived_at")
      .eq("institution_id", institutionId)
      .eq("semester_id", semesterId),
    supabase
      .from("courses")
      .select("id, code, title, units, department_id, required_room_type, required_features, archived_at")
      .eq("institution_id", institutionId),
    supabase
      .from("departments")
      .select("id, name, code, faculty_id")
      .eq("institution_id", institutionId),
    supabase
      .from("faculties")
      .select("id, name, code")
      .eq("institution_id", institutionId),
    supabase
      .from("course_offering_lecturers")
      .select("offering_id, lecturer_id, role, contact_hours, created_at")
      .eq("institution_id", institutionId)
      .is("archived_at", null),
    supabase
      .from("course_offering_groups")
      .select("offering_id, group_id")
      .eq("institution_id", institutionId)
      .is("archived_at", null),
    supabase
      .from("lecturers")
      .select("id, title, first_name, last_name, archived_at")
      .eq("institution_id", institutionId),
    supabase
      .from("student_groups")
      .select("id, name, code")
      .eq("institution_id", institutionId)
      .is("archived_at", null),
    supabase
      .from("rooms")
      .select("id, name, code, capacity, room_type, archived_at")
      .eq("institution_id", institutionId)
      .is("archived_at", null),
    supabase
      .from("room_features")
      .select("id, name")
      .eq("institution_id", institutionId)
      .is("archived_at", null),
    supabase
      .from("room_feature_links")
      .select("room_id, feature_id")
      .eq("institution_id", institutionId)
      .is("archived_at", null),
    supabase
      .from("room_availability")
      .select("room_id, day_of_week, opens_at, closes_at")
      .eq("institution_id", institutionId)
      .eq("semester_id", semesterId)
      .is("archived_at", null),
    supabase
      .from("lecturer_availability")
      .select("lecturer_id, day_of_week, opens_at, closes_at")
      .eq("institution_id", institutionId)
      .eq("semester_id", semesterId)
      .is("archived_at", null),
    supabase
      .from("timetable_versions")
      .select("id")
      .eq("institution_id", institutionId)
      .eq("semester_id", semesterId)
      .eq("status", "published")
      .maybeSingle(),
  ]);

  check([
    ["institution settings", settingsOutcome],
    ["course offerings", offeringsOutcome],
    ["courses", coursesOutcome],
    ["departments", departmentsOutcome],
    ["faculties", facultiesOutcome],
    ["offering lecturers", assignmentsOutcome],
    ["offering groups", linksOutcome],
    ["lecturers", lecturersOutcome],
    ["student groups", groupsOutcome],
    ["rooms", roomsOutcome],
    ["room features", featuresOutcome],
    ["room feature links", roomLinksOutcome],
    ["room availability", roomAvailabilityOutcome],
    ["lecturer availability", lecturerAvailabilityOutcome],
    ["live version", liveOutcome],
  ]);

  const courses = new Map(
    (
      (coursesOutcome.data ?? []) as {
        id: string;
        code: string;
        title: string;
        units: number;
        department_id: string;
        required_room_type: string;
        required_features: string[] | null;
        archived_at: string | null;
      }[]
    ).map((row) => [row.id, row]),
  );
  const departments = new Map(
    ((departmentsOutcome.data ?? []) as { id: string; name: string; code: string; faculty_id: string }[]).map(
      (row) => [row.id, row],
    ),
  );
  const faculties = new Map(
    ((facultiesOutcome.data ?? []) as { id: string; name: string; code: string }[]).map((row) => [
      row.id,
      row,
    ]),
  );
  const lecturers = (lecturersOutcome.data ?? []) as {
    id: string;
    title: string | null;
    first_name: string;
    last_name: string;
    archived_at: string | null;
  }[];
  const lecturerNames = new Map(lecturers.map((row) => [row.id, nameOf(row)]));
  const groups = (groupsOutcome.data ?? []) as { id: string; name: string; code: string }[];
  const featureNames = new Map(
    ((featuresOutcome.data ?? []) as { id: string; name: string }[]).map((row) => [row.id, row.name]),
  );
  const roomFeatures = new Map<string, string[]>();
  for (const link of (roomLinksOutcome.data ?? []) as { room_id: string; feature_id: string }[]) {
    const name = featureNames.get(link.feature_id);
    if (!name) continue;
    const list = roomFeatures.get(link.room_id) ?? [];
    list.push(name);
    roomFeatures.set(link.room_id, list);
  }

  const rooms: SchedulingRoom[] = (
    (roomsOutcome.data ?? []) as {
      id: string;
      name: string;
      code: string;
      capacity: number;
      room_type: string;
      archived_at: string | null;
    }[]
  ).map((row) => ({ ...row, features: roomFeatures.get(row.id) ?? [] }));

  const roomAvailability = (roomAvailabilityOutcome.data ?? []) as SchedulingInput["roomAvailability"];
  const lecturerAvailability = (lecturerAvailabilityOutcome.data ?? []) as SchedulingInput["lecturerAvailability"];

  const assignments = new Map<
    string,
    { lecturer_id: string; role: string; contact_hours: number | null; created_at: string }[]
  >();
  for (const row of (assignmentsOutcome.data ?? []) as {
    offering_id: string;
    lecturer_id: string;
    role: string;
    contact_hours: number | null;
    created_at: string;
  }[]) {
    const list = assignments.get(row.offering_id) ?? [];
    list.push(row);
    assignments.set(row.offering_id, list);
  }

  const groupsByOffering = new Map<string, string[]>();
  for (const link of (linksOutcome.data ?? []) as { offering_id: string; group_id: string }[]) {
    const list = groupsByOffering.get(link.offering_id) ?? [];
    list.push(link.group_id);
    groupsByOffering.set(link.offering_id, list);
  }

  const inScopeDepartment = (departmentId: string) => {
    if (scope.departmentId) return departmentId === scope.departmentId;
    if (scope.facultyId) return departments.get(departmentId)?.faculty_id === scope.facultyId;
    return true;
  };

  const offerings = (
    (offeringsOutcome.data ?? []) as {
      id: string;
      course_id: string;
      expected_size: number | null;
      coordinator_lecturer_id: string | null;
      archived_at: string | null;
    }[]
  )
    .filter((row) => !row.archived_at)
    .map((row) => {
      const course = courses.get(row.course_id);
      if (!course || course.archived_at) return null;
      if (!inScopeDepartment(course.department_id)) return null;

      const assigned = [...(assignments.get(row.id) ?? [])].sort((left, right) => {
        const leftRole = left.role === "lead" ? 0 : 1;
        const rightRole = right.role === "lead" ? 0 : 1;
        if (leftRole !== rightRole) return leftRole - rightRole;
        return left.created_at.localeCompare(right.created_at);
      });
      const lead = assigned[0]?.lecturer_id ?? row.coordinator_lecturer_id ?? null;
      const contactHours = assigned.reduce(
        (best, assignment) =>
          assignment.contact_hours !== null && assignment.contact_hours > best
            ? assignment.contact_hours
            : best,
        0,
      );

      return {
        id: row.id,
        label: `${course.code} · ${course.title}`,
        course_code: course.code,
        course_title: course.title,
        department_id: course.department_id,
        expected_size: row.expected_size,
        required_room_type: course.required_room_type,
        required_features: course.required_features ?? [],
        lecturer_id: lead,
        group_ids: groupsByOffering.get(row.id) ?? [],
        demand_minutes: weeklyDemandMinutes(contactHours > 0 ? contactHours : null, course.units),
      };
    })
    .filter((offering): offering is NonNullable<typeof offering> => offering !== null);

  const live = liveOutcome.data as { id: string } | null;
  let liveEntries: (SchedulingEntry & { department_id: string | null; is_fixed: boolean })[] = [];
  if (live) {
    const entriesOutcome = await supabase
      .from("timetable_entries")
      .select("offering_id, lecturer_id, room_id, group_id, day_of_week, starts_at, ends_at, department_id, is_fixed")
      .eq("institution_id", institutionId)
      .eq("version_id", live.id);
    if (entriesOutcome.error) fail("live timetable entries", entriesOutcome.error.message);
    liveEntries = (entriesOutcome.data ?? []) as typeof liveEntries;
  }

  const insideScope = (entry: { department_id: string | null }) =>
    entry.department_id === null ? scope.departmentId === null && scope.facultyId === null : inScopeDepartment(entry.department_id);

  const existing: SchedulingEntry[] = liveEntries
    .filter((entry) => !insideScope(entry))
    .map((entry) => ({
      offering_id: entry.offering_id,
      lecturer_id: entry.lecturer_id,
      room_id: entry.room_id,
      group_id: entry.group_id,
      day_of_week: entry.day_of_week,
      starts_at: entry.starts_at,
      ends_at: entry.ends_at,
    }));

  // Fixed entries inside the scope are copied into the new draft; publishing
  // replaces the scope, so leaving them out would silently drop them.
  const fixed: SchedulingEntry[] = liveEntries
    .filter((entry) => insideScope(entry) && entry.is_fixed)
    .map((entry) => ({
      offering_id: entry.offering_id,
      lecturer_id: entry.lecturer_id,
      room_id: entry.room_id,
      group_id: entry.group_id,
      day_of_week: entry.day_of_week,
      starts_at: entry.starts_at,
      ends_at: entry.ends_at,
    }));

  const scopeName = scope.departmentId
    ? departments.get(scope.departmentId)?.name ?? "Department"
    : scope.facultyId
      ? faculties.get(scope.facultyId)?.name ?? "Faculty"
      : "Institution";

  const input: SchedulingInput = {
    semester_id: semester.id,
    settings: settingsFrom((settingsOutcome.data as InstitutionSettingsRow | null) ?? null),
    offerings,
    rooms,
    lecturers: lecturers
      .filter((row) => !row.archived_at)
      .map((row) => ({
        id: row.id,
        name: lecturerNames.get(row.id) ?? "Lecturer",
        availability: [],
      })),
    groups,
    existing,
    fixed,
    roomAvailability,
    lecturerAvailability,
    seed,
  };

  return {
    input,
    semester,
    title: `Generated ${semester.name} · ${scopeName}`,
    summary: {
      offerings: offerings.length,
      groups: offerings.reduce((total, offering) => total + Math.max(1, offering.group_ids.length), 0),
      demandMinutes: offerings.reduce((total, offering) => total + offering.demand_minutes, 0),
      rooms: rooms.length,
      lecturers: input.lecturers.length,
      fixedEntries: fixed.length,
      existingEntries: existing.length,
    },
  };
}

export type SchedulingRunRow = {
  id: string;
  institution_id: string;
  semester_id: string;
  department_id: string | null;
  faculty_id: string | null;
  status: "queued" | "running" | "completed" | "failed" | "cancelled";
  seed: number;
  engine_version: string;
  input: Record<string, unknown>;
  state: Record<string, unknown>;
  result: Record<string, unknown> | null;
  unplaced: { offering_id: string; label: string; reason: string; blocking: string[] }[];
  progress: number;
  draft_id: string | null;
  cancel_requested: boolean;
  error: string | null;
  started_at: string | null;
  completed_at: string | null;
  duration_ms: number | null;
  created_at: string;
  updated_at: string;
};

export async function loadSchedulingRun(institutionId: string, runId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("scheduling_runs")
    .select("*")
    .eq("institution_id", institutionId)
    .eq("id", runId)
    .maybeSingle();
  if (error) fail("generation run", error.message);
  return (data as SchedulingRunRow | null) ?? null;
}

export async function listSchedulingRuns(institutionId: string, semesterId?: string) {
  const supabase = await createClient();
  let query = supabase
    .from("scheduling_runs")
    .select("*")
    .eq("institution_id", institutionId);
  if (semesterId) query = query.eq("semester_id", semesterId);

  const [outcome, semesters, departments, faculties] = await Promise.all([
    query.order("created_at", { ascending: false }).limit(15),
    supabase.from("semesters").select("id, name").eq("institution_id", institutionId),
    supabase.from("departments").select("id, name, code").eq("institution_id", institutionId),
    supabase.from("faculties").select("id, name, code").eq("institution_id", institutionId),
  ]);

  check([
    ["generation runs", outcome],
    ["semesters", semesters],
    ["departments", departments],
    ["faculties", faculties],
  ]);

  const semesterNames = new Map(
    ((semesters.data ?? []) as { id: string; name: string }[]).map((row) => [row.id, row.name]),
  );
  const departmentNames = new Map(
    ((departments.data ?? []) as { id: string; name: string; code: string }[]).map((row) => [
      row.id,
      `${row.code} · ${row.name}`,
    ]),
  );
  const facultyNames = new Map(
    ((faculties.data ?? []) as { id: string; name: string; code: string }[]).map((row) => [
      row.id,
      `${row.code} · ${row.name}`,
    ]),
  );

  return ((outcome.data ?? []) as SchedulingRunRow[]).map((run) => ({
    ...run,
    semesterName: semesterNames.get(run.semester_id) ?? "—",
    scopeName: run.department_id
      ? departmentNames.get(run.department_id) ?? "Department"
      : run.faculty_id
        ? facultyNames.get(run.faculty_id) ?? "Faculty"
        : "Whole institution",
  }));
}

export function runResultSummary(run: SchedulingRunRow) {
  const result = (run.result ?? {}) as {
    score?: { total?: number; breakdown?: Record<string, number> };
    stats?: {
      offeringCount?: number;
      placedOfferings?: number;
      demandedMinutes?: number;
      scheduledMinutes?: number;
      blocks?: number;
    };
  };
  const input = run.input as { offerings?: unknown[] };
  return {
    score: result.score ?? null,
    stats: result.stats ?? null,
    offerings: Array.isArray(input.offerings) ? input.offerings.length : 0,
  };
}

