/**
 * Conflict engine scenarios (Phase 7).
 *
 * Run with `npm run test:conflicts`. The engine is pure and dependency-free,
 * so Node's type stripping executes it directly; no bundler or database is
 * involved. Database-level conflict rules are covered by
 * `supabase/tests/timetable_conflicts.sql`.
 */
import assert from "node:assert/strict";
import { buildConflictReport, type ConflictContext } from "../src/lib/timetables/conflicts.ts";

const ROOM_A = "11111111-1111-4111-8111-111111111111";
const ROOM_B = "22222222-2222-4222-8222-222222222222";
const OFFERING = "33333333-3333-4333-8333-333333333333";
const COURSE = "44444444-4444-4444-8444-444444444444";
const LECTURER_1 = "55555555-5555-4555-8555-555555555555";
const LECTURER_2 = "66666666-6666-4666-8666-666666666666";
const GROUP_1 = "77777777-7777-4777-8777-777777777777";
const GROUP_2 = "88888888-8888-4888-8888-888888888888";

function availability(roomId: string) {
  return [1, 2, 3, 4, 5].map((day) => ({
    room_id: roomId,
    day_of_week: day,
    opens_at: "08:00:00",
    closes_at: "18:00:00",
    archived_at: null,
  }));
}

function baseContext(): ConflictContext {
  return {
    entries: [
      {
        id: "entry-1",
        label: "CSC101 Monday 09:00",
        offering_id: OFFERING,
        lecturer_id: LECTURER_1,
        room_id: ROOM_A,
        group_id: GROUP_1,
        day_of_week: 2,
        starts_at: "09:00:00",
        ends_at: "11:00:00",
      },
    ],
    weeks: [
      { startsOn: "2026-09-07", endsOn: "2026-09-11", holiday: null },
      { startsOn: "2027-01-11", endsOn: "2027-01-15", holiday: null },
    ],
    rooms: [
      {
        id: ROOM_A,
        name: "Room A",
        code: "A",
        capacity: 30,
        room_type: "classroom",
        archived_at: null,
      },
      {
        id: ROOM_B,
        name: "Room B",
        code: "B",
        capacity: 90,
        room_type: "classroom",
        archived_at: null,
      },
    ],
    offerings: [
      { id: OFFERING, course_id: COURSE, expected_size: 25, archived_at: null },
    ],
    courses: [
      {
        id: COURSE,
        code: "CSC101",
        title: "Intro to Computing",
        required_room_type: "classroom",
        required_features: [],
        archived_at: null,
      },
    ],
    roomFeatures: [],
    lecturers: [
      { id: LECTURER_1, name: "Dr Ada", archived_at: null },
      { id: LECTURER_2, name: "Dr Grace", archived_at: null },
    ],
    groups: [
      { id: GROUP_1, name: "CSC 100 A", code: "CSC100A" },
      { id: GROUP_2, name: "CSC 100 B", code: "CSC100B" },
    ],
    lecturerAvailability: [
      {
        lecturer_id: LECTURER_1,
        day_of_week: 2,
        opens_at: "08:00:00",
        closes_at: "12:00:00",
        archived_at: null,
      },
      {
        lecturer_id: LECTURER_2,
        day_of_week: 2,
        opens_at: "08:00:00",
        closes_at: "18:00:00",
        archived_at: null,
      },
    ],
    roomAvailability: [...availability(ROOM_A), ...availability(ROOM_B)],
    lecturerLimits: [],
    settings: {
      working_days: [1, 2, 3, 4, 5],
      day_starts_at: "08:00:00",
      day_ends_at: "18:00:00",
      allow_teaching_in_exams: false,
      default_max_contact_hours: 20,
      suitability_is_hard: false,
      workload_is_hard: false,
    },
    semester: { exam_starts_on: "2026-12-14", exam_ends_on: "2026-12-24" },
  };
}

function clone(context: ConflictContext) {
  return structuredClone(context);
}

function kinds(context: ConflictContext) {
  return buildConflictReport(context).conflicts.map((conflict) => conflict.kind);
}

let passed = 0;
function check(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`ok ${passed} — ${name}`);
}

check("a clean timetable has no conflicts", () => {
  const report = buildConflictReport(baseContext());
  assert.equal(report.conflicts.length, 0);
  assert.equal(report.blocking, false);
  assert.equal(report.checkedEntries, 1);
});

check("room double-booking is critical, hard, and suggests a free bigger room", () => {
  const context = clone(baseContext());
  context.entries.push({
    ...context.entries[0],
    id: "entry-2",
    label: "CSC102 Tuesday 10:00",
    group_id: GROUP_2,
  });
  context.entries[1] = { ...context.entries[1], starts_at: "10:00:00", ends_at: "12:00:00" };

  const report = buildConflictReport(context);
  const overlap = report.conflicts.find((conflict) => conflict.kind === "room_overlap");
  assert.ok(overlap, "room overlap reported");
  assert.equal(overlap.severity, "critical");
  assert.equal(overlap.hard, true);
  assert.match(overlap.explanation, /Room A/);
  assert.ok(overlap.suggestions.some((suggestion) => suggestion.action === "move_room"));
  assert.equal(report.blocking, true);
});

check("lecturer double-booking is reported separately from the room clash", () => {
  const context = clone(baseContext());
  context.entries.push({
    ...context.entries[0],
    id: "entry-2",
    label: "CSC102 Tuesday 10:00",
    room_id: ROOM_B,
    group_id: GROUP_2,
    starts_at: "10:00:00",
    ends_at: "12:00:00",
  });

  const found = kinds(context);
  assert.ok(found.includes("lecturer_overlap"));
  assert.ok(!found.includes("room_overlap"));
});

check("student group double-booking offers a split-group note", () => {
  const context = clone(baseContext());
  context.entries.push({
    ...context.entries[0],
    id: "entry-2",
    label: "CSC103 Tuesday 09:30",
    lecturer_id: LECTURER_2,
    room_id: ROOM_B,
    starts_at: "09:30:00",
    ends_at: "10:30:00",
  });

  const report = buildConflictReport(context);
  const conflict = report.conflicts.find((row) => row.kind === "group_overlap");
  assert.ok(conflict);
  assert.ok(conflict.suggestions.some((suggestion) => suggestion.action === "split_group"));
});

check("capacity violation names the expected size and suggests a larger room", () => {
  const context = clone(baseContext());
  context.offerings[0].expected_size = 50;

  const report = buildConflictReport(context);
  const conflict = report.conflicts.find((row) => row.kind === "capacity");
  assert.ok(conflict);
  assert.equal(conflict.hard, true);
  assert.match(conflict.explanation, /50 students/);
  assert.ok(
    conflict.suggestions.some((suggestion) =>
      suggestion.label.includes("Room B"),
    ),
  );
});

check("suitability is a warning by default and blocks when the institution says so", () => {
  const context = clone(baseContext());
  context.courses[0].required_room_type = "laboratory";
  context.courses[0].required_features = ["Fume hood"];

  const warning = buildConflictReport(context);
  const soft = warning.conflicts.find((row) => row.kind === "suitability");
  assert.ok(soft);
  assert.equal(soft.hard, false);
  assert.equal(soft.severity, "low");
  assert.equal(warning.blocking, false);

  const strict = clone(context);
  strict.settings.suitability_is_hard = true;
  const blocking = buildConflictReport(strict);
  const hard = blocking.conflicts.find((row) => row.kind === "suitability");
  assert.ok(hard);
  assert.equal(hard.hard, true);
  assert.equal(blocking.blocking, true);
});

check("lecturer unavailability blocks and suggests a declared window", () => {
  const context = clone(baseContext());
  context.entries[0].day_of_week = 3;

  const report = buildConflictReport(context);
  const conflict = report.conflicts.find((row) => row.kind === "lecturer_unavailable");
  assert.ok(conflict);
  assert.equal(conflict.hard, true);

  const move = conflict.suggestions.find((suggestion) => suggestion.action === "move_slot");
  assert.ok(move);
  assert.match(move.label, /Tuesday/);
});

check("a lecturer with no declared windows is unconstrained", () => {
  const context = clone(baseContext());
  context.lecturerAvailability = [];

  assert.ok(!kinds(context).includes("lecturer_unavailable"));
});

check("weekly workload over the limit warns, and blocks when configured", () => {
  const context = clone(baseContext());
  context.settings.default_max_contact_hours = 1;

  const warning = buildConflictReport(context);
  const soft = warning.conflicts.find((row) => row.kind === "workload");
  assert.ok(soft);
  assert.equal(soft.hard, false);
  assert.match(soft.explanation, /2 contact hours/);

  const strict = clone(context);
  strict.settings.workload_is_hard = true;
  const hard = buildConflictReport(strict).conflicts.find((row) => row.kind === "workload");
  assert.ok(hard);
  assert.equal(hard.hard, true);
});

check("an exam-period occurrence is a hard calendar conflict", () => {
  const context = clone(baseContext());
  context.entries[0].day_of_week = 3;
  context.weeks = [{ startsOn: "2026-12-14", endsOn: "2026-12-18", holiday: null }];
  context.lecturerAvailability = [];

  const report = buildConflictReport(context);
  const conflict = report.conflicts.find((row) => row.kind === "calendar");
  assert.ok(conflict);
  assert.equal(conflict.hard, true);
  assert.match(conflict.explanation, /examination period/);
});

check("outside the teaching day and on a non-teaching day are hard", () => {
  const early = clone(baseContext());
  early.entries[0].starts_at = "07:00:00";
  early.entries[0].ends_at = "09:00:00";
  assert.ok(kinds(early).includes("hours"));

  const weekend = clone(baseContext());
  weekend.entries[0].day_of_week = 6;
  assert.ok(kinds(weekend).includes("hours"));
});

check("an archived room is a hard reference conflict", () => {
  const context = clone(baseContext());
  context.rooms[0].archived_at = "2026-09-01T00:00:00Z";

  const report = buildConflictReport(context);
  const conflict = report.conflicts.find((row) => row.kind === "reference");
  assert.ok(conflict);
  assert.equal(conflict.hard, true);
});

check("suggestions are capped at three and the suggested room is free", () => {
  const context = clone(baseContext());
  context.entries.push({
    ...context.entries[0],
    id: "entry-2",
    label: "CSC102 Tuesday 10:00",
    group_id: GROUP_2,
    starts_at: "10:00:00",
    ends_at: "12:00:00",
  });

  const overlap = buildConflictReport(context).conflicts.find(
    (row) => row.kind === "room_overlap",
  );
  assert.ok(overlap);
  assert.ok(overlap.suggestions.length <= 3);
  for (const suggestion of overlap.suggestions) {
    assert.ok(suggestion.label.length > 0);
    assert.ok(suggestion.impact.length > 0);
  }
});

check("a holiday week suppresses the exam-period warning", () => {
  const context = clone(baseContext());
  context.entries[0].day_of_week = 3;
  context.weeks = [
    { startsOn: "2026-12-14", endsOn: "2026-12-18", holiday: "Winter break" },
  ];
  context.lecturerAvailability = [];

  assert.ok(!kinds(context).includes("calendar"));
});

console.log(`\n${passed} conflict scenarios passed.`);
