/**
 * Workload arithmetic scenarios (Phase 9).
 *
 * Run with `npm run test:workloads`. The rules are pure, so Node's type
 * stripping runs them directly. Database state transitions, scope guards and
 * grants are covered by `supabase/tests/workloads.sql`.
 */
import assert from "node:assert/strict";
import {
  bandFor,
  buildWorkloadRows,
  contactHoursByLecturer,
  resolveLimit,
  summariseWorkload,
  teachingCalendar,
  utilisationFor,
  type WorkloadEntry,
  type WorkloadLecturer,
  type WorkloadLimit,
  type WorkloadSemester,
} from "../src/lib/workloads/calc.ts";

const DEPARTMENT = "11111111-1111-4111-8111-111111111111";
const FACULTY = "22222222-2222-4222-8222-222222222222";
const LECTURER_A = "33333333-3333-4333-8333-333333333333";
const LECTURER_B = "44444444-4444-4444-8444-444444444444";
const LECTURER_C = "55555555-5555-4555-8555-555555555555";

// Monday 5 January 2026 to Friday 27 March 2026: twelve teaching weeks.
const SEMESTER: WorkloadSemester = {
  teaching_starts_on: "2026-01-05",
  teaching_ends_on: "2026-03-27",
  working_days: [1, 2, 3, 4, 5],
};

function entry(
  lecturerId: string,
  day: number,
  startsAt: string,
  endsAt: string,
): WorkloadEntry {
  return {
    lecturer_id: lecturerId,
    day_of_week: day,
    starts_at: startsAt,
    ends_at: endsAt,
  };
}

function lecturer(
  id: string,
  name: string,
  overrides: Partial<WorkloadLecturer> = {},
): WorkloadLecturer {
  return {
    id,
    name,
    staffNumber: id.slice(0, 4),
    departmentId: DEPARTMENT,
    departmentName: "Computer Science",
    facultyId: FACULTY,
    ...overrides,
  };
}

// Calendar ------------------------------------------------------------------
const plain = teachingCalendar(SEMESTER, []);
assert.equal(plain.countByWeekday.get(1), 12, "twelve Mondays in the teaching period");
assert.equal(plain.countByWeekday.get(5), 12, "twelve Fridays in the teaching period");
assert.equal(plain.countByWeekday.get(6), undefined, "Saturdays are not working days");
assert.equal(plain.teachingWeeks, 12, "twelve teaching weeks");

const oneHoliday = teachingCalendar(SEMESTER, [
  { starts_on: "2026-02-11", ends_on: "2026-02-11" },
]);
assert.equal(oneHoliday.countByWeekday.get(3), 11, "the holiday Wednesday is skipped");
assert.equal(oneHoliday.countByWeekday.get(1), 12, "other weekdays are unaffected");
assert.equal(oneHoliday.teachingWeeks, 12, "a holiday does not create a week");

const wholeWeek = teachingCalendar(SEMESTER, [
  { starts_on: "2026-02-09", ends_on: "2026-02-13" },
]);
assert.equal(wholeWeek.countByWeekday.get(1), 11, "the fully closed week has no Monday");
assert.equal(wholeWeek.teachingWeeks, 12, "the closed week still counts as a teaching week");

const weekendOnly = teachingCalendar(
  { ...SEMESTER, working_days: [1, 2, 3, 4, 5, 6] },
  [{ starts_on: "2026-02-14", ends_on: "2026-02-15" }],
);
assert.equal(weekendOnly.countByWeekday.get(6), 10, "eleven Saturdays minus the holiday Saturday");

// Hours ---------------------------------------------------------------------
const entries = [
  entry(LECTURER_A, 1, "08:00:00", "10:00:00"),
  entry(LECTURER_A, 3, "12:00:00", "13:00:00"),
  entry(LECTURER_B, 2, "09:00:00", "10:30:00"),
];
const hours = contactHoursByLecturer(entries, SEMESTER, []);
assert.equal(hours.get(LECTURER_A), 36, "2h x 12 Mondays plus 1h x 12 Wednesdays is 36");
assert.equal(hours.get(LECTURER_B), 18, "1.5h x 12 Tuesdays is 18");

const holidayHours = contactHoursByLecturer(entries, SEMESTER, [
  { starts_on: "2026-02-09", ends_on: "2026-02-13" },
]);
assert.equal(holidayHours.get(LECTURER_A), 33, "the closed week removes 2h + 1h");

const noLecturer = contactHoursByLecturer(
  [{ lecturer_id: null, day_of_week: 4, starts_at: "08:00:00", ends_at: "09:00:00" }],
  SEMESTER,
  [],
);
assert.equal(noLecturer.size, 0, "an entry without a lecturer contributes to nobody");

// Limits --------------------------------------------------------------------
const limits: WorkloadLimit[] = [
  { faculty_id: FACULTY, lecturer_id: null, max_contact_hours: 15 },
  { faculty_id: null, lecturer_id: LECTURER_A, max_contact_hours: 10 },
];

assert.equal(
  resolveLimit({ id: LECTURER_A, facultyId: FACULTY }, limits, 20),
  10,
  "the lecturer override wins",
);
assert.equal(
  resolveLimit({ id: LECTURER_B, facultyId: FACULTY }, limits, 20),
  15,
  "the faculty default applies when the lecturer has no override",
);
assert.equal(
  resolveLimit({ id: LECTURER_C, facultyId: null }, limits, 20),
  20,
  "a lecturer outside a faculty falls back to the institution default",
);

// Bands ---------------------------------------------------------------------
assert.equal(bandFor(8.9, 10), "within");
assert.equal(bandFor(9, 10), "approaching", "90% is approaching");
assert.equal(bandFor(10, 10), "approaching", "exactly at the limit is not an overload");
assert.equal(bandFor(10.1, 10), "over");
assert.equal(bandFor(0, 0), "within");
assert.equal(utilisationFor(7.5, 10), 75);
assert.equal(utilisationFor(10, 0), 0);

// Rows ----------------------------------------------------------------------
const rows = buildWorkloadRows({
  lecturers: [
    lecturer(LECTURER_A, "Ada Lovelace"),
    lecturer(LECTURER_B, "Grace Hopper"),
    lecturer(LECTURER_C, "Katherine Johnson", { facultyId: null }),
  ],
  entries,
  rows: [
    { lecturer_id: LECTURER_A, non_teaching_hours: 5 },
    { lecturer_id: LECTURER_C, non_teaching_hours: 12 },
  ],
  limits,
  institutionDefault: 20,
  semester: SEMESTER,
  holidays: [],
});

assert.equal(rows.length, 3, "lecturers without teaching still get a row");
const ada = rows.find((row) => row.lecturerId === LECTURER_A);
assert.ok(ada);
assert.equal(ada.contactHours, 36);
assert.equal(ada.nonTeachingHours, 5);
assert.equal(ada.totalHours, 41);
assert.equal(ada.limitHours, 10);
assert.equal(ada.utilisation, 410);
assert.equal(ada.band, "over");
assert.equal(ada.teachingWeeks, 12);

const grace = rows.find((row) => row.lecturerId === LECTURER_B);
assert.ok(grace);
assert.equal(grace.nonTeachingHours, 0, "a missing manual row reads as zero");
assert.equal(grace.totalHours, 18);
assert.equal(grace.limitHours, 15);
assert.equal(grace.band, "over");

const katherine = rows.find((row) => row.lecturerId === LECTURER_C);
assert.ok(katherine);
assert.equal(katherine.contactHours, 0, "no published entries means no contact hours");
assert.equal(katherine.totalHours, 12);
assert.equal(katherine.limitHours, 20);
assert.equal(katherine.band, "within");

const summary = summariseWorkload(rows);
assert.equal(summary.lecturers, 3);
assert.equal(summary.contactHours, 54);
assert.equal(summary.nonTeachingHours, 17);
assert.equal(summary.totalHours, 71);
assert.equal(summary.over, 2);
assert.equal(summary.approaching, 0);

// Ordering ------------------------------------------------------------------
assert.deepEqual(
  rows.map((row) => row.lecturerName),
  ["Ada Lovelace", "Grace Hopper", "Katherine Johnson"],
  "rows are ordered by lecturer name",
);

console.log("workload rules: all assertions passed");
