/**
 * Workload arithmetic (FR-WL-001/002, OQ-052/053).
 *
 * A timetable entry is a weekly pattern, so its semester contribution is its
 * duration times the number of times its weekday occurs inside the teaching
 * period, minus holidays. Nothing here reads the database, which keeps the
 * rules testable and identical between the report, the submission snapshot and
 * the conflict engine.
 */

export type WorkloadSemester = {
  teaching_starts_on: string;
  teaching_ends_on: string;
  working_days: number[];
};

export type WorkloadHoliday = {
  starts_on: string;
  ends_on: string;
};

export type WorkloadEntry = {
  lecturer_id: string | null;
  day_of_week: number;
  starts_at: string;
  ends_at: string;
};

export type WorkloadLecturer = {
  id: string;
  name: string;
  staffNumber: string;
  departmentId: string;
  departmentName: string;
  facultyId: string | null;
};

export type WorkloadLimit = {
  faculty_id: string | null;
  lecturer_id: string | null;
  max_contact_hours: number;
};

export type WorkloadBand = "within" | "approaching" | "over";

export type WorkloadRow = {
  lecturerId: string;
  lecturerName: string;
  staffNumber: string;
  departmentId: string;
  contactHours: number;
  nonTeachingHours: number;
  totalHours: number;
  limitHours: number;
  utilisation: number;
  teachingWeeks: number;
  band: WorkloadBand;
};

/** Percentage of the limit at which a lecturer is flagged as approaching. */
export const APPROACHING_RATIO = 0.9;

const DAY_MS = 86_400_000;

function utc(date: string) {
  const [year, month, day] = date.split("-").map(Number);
  return Date.UTC(year, (month ?? 1) - 1, day ?? 1);
}

function isoDate(time: number) {
  return new Date(time).toISOString().slice(0, 10);
}

/** ISO weekday: Monday = 1 … Sunday = 7. */
function isoWeekday(time: number) {
  const day = new Date(time).getUTCDay();
  return day === 0 ? 7 : day;
}

export function minutesOf(value: string) {
  const [hours, minutes] = value.split(":").map(Number);
  return (hours ?? 0) * 60 + (minutes ?? 0);
}

export function entryHours(entry: WorkloadEntry) {
  return Math.max(0, minutesOf(entry.ends_at) - minutesOf(entry.starts_at)) / 60;
}

/**
 * Teaching dates grouped by weekday, excluding any date inside a holiday.
 * `teaching_weeks` counts the distinct Monday-started weeks that still have at
 * least one working day.
 */
export function teachingCalendar(
  semester: WorkloadSemester,
  holidays: WorkloadHoliday[],
): { countByWeekday: Map<number, number>; teachingWeeks: number } {
  const start = utc(semester.teaching_starts_on);
  const end = utc(semester.teaching_ends_on);
  const workingDays = new Set(semester.working_days.length > 0 ? semester.working_days : [1, 2, 3, 4, 5]);

  const closed = new Set<string>();
  for (const holiday of holidays) {
    const from = utc(holiday.starts_on);
    const to = utc(holiday.ends_on);
    for (let time = from; time <= to; time += DAY_MS) {
      closed.add(isoDate(time));
    }
  }

  const countByWeekday = new Map<number, number>();
  const weeks = new Set<string>();
  for (let time = start; time <= end; time += DAY_MS) {
    const weekday = isoWeekday(time);
    if (!workingDays.has(weekday)) continue;
    const date = isoDate(time);
    if (closed.has(date)) {
      weeks.add(isoDate(time - (weekday - 1) * DAY_MS));
      continue;
    }
    countByWeekday.set(weekday, (countByWeekday.get(weekday) ?? 0) + 1);
    weeks.add(isoDate(time - (weekday - 1) * DAY_MS));
  }

  return { countByWeekday, teachingWeeks: weeks.size };
}

export function contactHoursByLecturer(
  entries: WorkloadEntry[],
  semester: WorkloadSemester,
  holidays: WorkloadHoliday[],
): Map<string, number> {
  const { countByWeekday } = teachingCalendar(semester, holidays);
  const totals = new Map<string, number>();

  for (const entry of entries) {
    if (!entry.lecturer_id) continue;
    const occurrences = countByWeekday.get(entry.day_of_week) ?? 0;
    const hours = entryHours(entry) * occurrences;
    totals.set(entry.lecturer_id, (totals.get(entry.lecturer_id) ?? 0) + hours);
  }

  for (const [lecturerId, hours] of totals) {
    totals.set(lecturerId, Math.round(hours * 10) / 10);
  }

  return totals;
}

/**
 * Most specific limit wins: the lecturer's own override, then their faculty's,
 * then the institution default.
 */
export function resolveLimit(
  lecturer: Pick<WorkloadLecturer, "id" | "facultyId">,
  limits: WorkloadLimit[],
  institutionDefault: number,
) {
  return resolveLimitFor(lecturer.id, lecturer.facultyId, limits, institutionDefault);
}

/** Same resolution for callers that hold ids rather than a lecturer object. */
export function resolveLimitFor(
  lecturerId: string,
  facultyId: string | null,
  limits: WorkloadLimit[],
  institutionDefault: number,
) {
  const own = limits.find((limit) => limit.lecturer_id === lecturerId);
  if (own) return own.max_contact_hours;

  if (facultyId) {
    const faculty = limits.find(
      (limit) => limit.lecturer_id === null && limit.faculty_id === facultyId,
    );
    if (faculty) return faculty.max_contact_hours;
  }

  return institutionDefault;
}

export function bandFor(totalHours: number, limitHours: number): WorkloadBand {
  if (limitHours <= 0) return "within";
  if (totalHours > limitHours) return "over";
  if (totalHours >= limitHours * APPROACHING_RATIO) return "approaching";
  return "within";
}

export function utilisationFor(totalHours: number, limitHours: number) {
  if (limitHours <= 0) return 0;
  return Math.round((totalHours / limitHours) * 1000) / 10;
}

/**
 * Builds the report: one row per active lecturer in the department, including
 * lecturers with no published teaching (they still carry non-teaching load).
 */
export function buildWorkloadRows({
  lecturers,
  entries,
  rows,
  limits,
  institutionDefault,
  semester,
  holidays,
}: {
  lecturers: WorkloadLecturer[];
  entries: WorkloadEntry[];
  rows: { lecturer_id: string; non_teaching_hours: number }[];
  limits: WorkloadLimit[];
  institutionDefault: number;
  semester: WorkloadSemester;
  holidays: WorkloadHoliday[];
}): WorkloadRow[] {
  const contact = contactHoursByLecturer(entries, semester, holidays);
  const { teachingWeeks } = teachingCalendar(semester, holidays);
  const nonTeaching = new Map(rows.map((row) => [row.lecturer_id, Number(row.non_teaching_hours)]));

  return lecturers
    .map((lecturer) => {
      const contactHours = Math.round((contact.get(lecturer.id) ?? 0) * 10) / 10;
      const nonTeachingHours = Math.round((nonTeaching.get(lecturer.id) ?? 0) * 10) / 10;
      const totalHours = Math.round((contactHours + nonTeachingHours) * 10) / 10;
      const limitHours = resolveLimit(lecturer, limits, institutionDefault);

      return {
        lecturerId: lecturer.id,
        lecturerName: lecturer.name,
        staffNumber: lecturer.staffNumber,
        departmentId: lecturer.departmentId,
        contactHours,
        nonTeachingHours,
        totalHours,
        limitHours,
        utilisation: utilisationFor(totalHours, limitHours),
        teachingWeeks,
        band: bandFor(totalHours, limitHours),
      };
    })
    .sort((a, b) => a.lecturerName.localeCompare(b.lecturerName));
}

export type WorkloadSummary = {
  lecturers: number;
  contactHours: number;
  nonTeachingHours: number;
  totalHours: number;
  over: number;
  approaching: number;
};

export function summariseWorkload(rows: WorkloadRow[]): WorkloadSummary {
  return rows.reduce<WorkloadSummary>(
    (summary, row) => ({
      lecturers: summary.lecturers + 1,
      contactHours: Math.round((summary.contactHours + row.contactHours) * 10) / 10,
      nonTeachingHours: Math.round((summary.nonTeachingHours + row.nonTeachingHours) * 10) / 10,
      totalHours: Math.round((summary.totalHours + row.totalHours) * 10) / 10,
      over: summary.over + (row.band === "over" ? 1 : 0),
      approaching: summary.approaching + (row.band === "approaching" ? 1 : 0),
    }),
    { lecturers: 0, contactHours: 0, nonTeachingHours: 0, totalHours: 0, over: 0, approaching: 0 },
  );
}
