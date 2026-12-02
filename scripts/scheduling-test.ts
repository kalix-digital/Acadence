/**
 * Generation engine scenarios (Phase 8).
 *
 * Run with `npm run test:scheduling`. The engine is pure and dependency-free,
 * so Node's type stripping executes it directly. Database-level lifecycle,
 * immutability and publication blocking are covered by
 * `supabase/tests/timetable_generation.sql`.
 */
import assert from "node:assert/strict";
import {
  blockDurations,
  buildSchedulingResult,
  emptySchedulingState,
  scheduleChunk,
  weeklyDemandMinutes,
  type SchedulingEntry,
  type SchedulingInput,
  type SchedulingOffering,
  type SchedulingRoom,
  type SchedulingState,
  type ScheduledBlock,
} from "../src/lib/scheduling/engine.ts";

const ROOM_SMALL = "11111111-1111-4111-8111-111111111111";
const ROOM_HALL = "22222222-2222-4222-8222-222222222222";
const LECTURER_A = "33333333-3333-4333-8333-333333333333";
const LECTURER_B = "44444444-4444-4444-8444-444444444444";
const GROUP_1 = "55555555-5555-4555-8555-555555555555";
const GROUP_2 = "66666666-6666-4666-8666-666666666666";

const DAYS = [1, 2, 3, 4, 5];

function roomWindowsFor(id: string, days = DAYS) {
  return days.map((day) => ({
    room_id: id,
    day_of_week: day,
    opens_at: "08:00:00",
    closes_at: "18:00:00",
  }));
}

function lecturerWindowsFor(id: string, days = DAYS) {
  return days.map((day) => ({
    lecturer_id: id,
    day_of_week: day,
    opens_at: "08:00:00",
    closes_at: "18:00:00",
  }));
}

function room(id: string, code: string, capacity: number, type: string): SchedulingRoom {
  return {
    id,
    name: code,
    code,
    capacity,
    room_type: type,
    archived_at: null,
    features: [],
  };
}

function offering(
  id: string,
  overrides: Partial<SchedulingOffering> = {},
): SchedulingOffering {
  return {
    id,
    label: `Course ${id.slice(0, 4)}`,
    course_code: `C${id.slice(0, 3)}`,
    course_title: "Course",
    department_id: "dept",
    expected_size: 30,
    required_room_type: "classroom",
    required_features: [],
    lecturer_id: LECTURER_A,
    group_ids: [GROUP_1],
    demand_minutes: 120,
    ...overrides,
  };
}

function baseInput(overrides: Partial<SchedulingInput> = {}): SchedulingInput {
  return {
    semester_id: "semester",
    settings: {
      working_days: [1, 2, 3, 4, 5],
      slot_minutes: 60,
      day_starts_at: "08:00:00",
      day_ends_at: "18:00:00",
      default_max_contact_hours: 20,
    },
    offerings: [
      offering("aaaaaaaa-0001"),
      offering("aaaaaaaa-0002", { group_ids: [GROUP_2], demand_minutes: 60 }),
      offering("aaaaaaaa-0003", {
        required_room_type: "lecture_hall",
        expected_size: 90,
        demand_minutes: 60,
      }),
    ],
    rooms: [room(ROOM_SMALL, "R1", 40, "classroom"), room(ROOM_HALL, "H1", 100, "lecture_hall")],
    lecturers: [
      { id: LECTURER_A, name: "Ada", availability: [] },
      { id: LECTURER_B, name: "Bola", availability: [] },
    ],
    groups: [
      { id: GROUP_1, name: "CS 100", code: "CS-100" },
      { id: GROUP_2, name: "CS 200", code: "CS-200" },
    ],
    existing: [],
    fixed: [],
    roomAvailability: [...roomWindowsFor(ROOM_SMALL), ...roomWindowsFor(ROOM_HALL)],
    lecturerAvailability: [
      ...lecturerWindowsFor(LECTURER_A),
      ...lecturerWindowsFor(LECTURER_B),
    ],
    seed: 12345,
    ...overrides,
  };
}

function minutes(value: string) {
  const [hour, minute] = value.split(":").map(Number);
  return hour * 60 + minute;
}

function runAll(input: SchedulingInput, budget = 20): SchedulingState {
  let state = emptySchedulingState(input);
  do {
    state = scheduleChunk(input, state, budget);
  } while (state.cursor < input.offerings.length);
  return state;
}

function overlap(left: ScheduledBlock, right: ScheduledBlock) {
  if (left.day_of_week !== right.day_of_week) return false;
  if (minutes(left.starts_at) >= minutes(right.ends_at)) return false;
  if (minutes(right.starts_at) >= minutes(left.ends_at)) return false;
  return (
    (left.room_id !== null && left.room_id === right.room_id) ||
    (left.lecturer_id !== null && left.lecturer_id === right.lecturer_id) ||
    (left.group_id !== null && left.group_id === right.group_id)
  );
}

function assertNoOverlaps(entries: ScheduledBlock[]) {
  for (let index = 0; index < entries.length; index += 1) {
    for (let other = index + 1; other < entries.length; other += 1) {
      assert.equal(
        overlap(entries[index], entries[other]),
        false,
        `entries ${index} and ${other} share a room, lecturer or group at the same time`,
      );
    }
  }
}

// Weekly demand and block splitting -----------------------------------------
assert.equal(weeklyDemandMinutes(3, 2), 180, "contact hours win over units");
assert.equal(weeklyDemandMinutes(null, 3), 180, "units are the fallback");
assert.deepEqual(blockDurations(90, 60), [60, 30], "90 minutes splits 60 + 30");
assert.deepEqual(blockDurations(120, 60), [60, 60], "two hours on a one-hour grid is two sessions");
assert.deepEqual(blockDurations(120, 120), [120], "two hours fits one block on a two-hour grid");
assert.deepEqual(blockDurations(180, 60), [60, 60, 60], "three hours splits into three");
assert.deepEqual(blockDurations(100, 180), [100], "a block never exceeds the demand");

// A feasible semester --------------------------------------------------------
const input = baseInput();
const state = runAll(input);
assert.equal(state.unplaced.length, 0, "a feasible input places every offering");
assert.equal(state.entries.length, 4, "one entry per group and demand block");
assertNoOverlaps(state.entries);

const hallEntry = state.entries.find((entry) => entry.offering_id === "aaaaaaaa-0003");
assert.ok(hallEntry, "the lecture-hall course was placed");
assert.equal(hallEntry?.room_id, ROOM_HALL, "suitability picks the lecture hall");
assert.ok(
  state.entries.every((entry) => entry.lecturer_id === LECTURER_A),
  "the lead lecturer is assigned",
);
assert.ok(
  state.entries.every(
    (entry) => minutes(entry.starts_at) >= 8 * 60 && minutes(entry.ends_at) <= 18 * 60,
  ),
  "entries stay inside the teaching day",
);
assert.ok(
  state.entries.every((entry) => [1, 2, 3, 4, 5].includes(entry.day_of_week)),
  "entries stay on working days",
);

// Determinism ----------------------------------------------------------------
const again = runAll(baseInput());
assert.deepEqual(again.entries, state.entries, "the same input and seed produce the same plan");
assert.deepEqual(again.unplaced, state.unplaced, "the same unplaced list is reproduced");

// Chunked execution matches one-shot execution -------------------------------
const chunked = runAll(baseInput(), 1);
assert.deepEqual(chunked.entries, state.entries, "resumable chunks produce the same entries");
assert.equal(chunked.cursor, input.offerings.length, "the cursor reaches the end");

// Result and score -----------------------------------------------------------
const result = buildSchedulingResult(input, state);
assert.equal(result.stats.blocks, 4);
assert.equal(result.stats.placedOfferings, 3);
assert.equal(result.stats.demandedMinutes, 240);
assert.equal(result.stats.scheduledMinutes, 240);
assert.ok(result.score.total >= 0 && result.score.total <= 100, "the score is a percentage");
for (const key of ["spread", "gaps", "compactDays", "roomFit"] as const) {
  assert.ok(
    result.score.breakdown[key] >= 0 && result.score.breakdown[key] <= 100,
    `${key} is normalised`,
  );
}

// Lecturer availability is hard ---------------------------------------------
const limited = baseInput({
  offerings: [offering("bbbbbbbb-0001", { demand_minutes: 120 })],
  lecturerAvailability: lecturerWindowsFor(LECTURER_A, [1]).map((window) => ({
    ...window,
    closes_at: "08:30:00",
  })),
});
const limitedState = runAll(limited);
assert.equal(limitedState.entries.length, 0, "a lecturer without a long enough window is not used");
assert.equal(limitedState.unplaced.length, 1, "the offering is reported unplaced");
assert.ok(
  limitedState.unplaced[0].blocking.some((reason) => reason.includes("availability")),
  "the blocking constraints name lecturer availability",
);

// A room that cannot fit the cohort is unplaced, not squeezed in -------------
const tooBig = baseInput({
  offerings: [offering("cccccccc-0001", { expected_size: 500 })],
});
const tooBigState = runAll(tooBig);
assert.equal(tooBigState.entries.length, 0, "no entry is written without a suitable room");
assert.equal(tooBigState.unplaced.length, 1);
assert.ok(
  tooBigState.unplaced[0].reason.includes("capacity"),
  "the unplaced reason names capacity",
);

// An offering without a lead lecturer is not silently unstaffed --------------
const unstaffed = baseInput({
  offerings: [offering("dddddddd-0001", { lecturer_id: null })],
});
const unstaffedState = runAll(unstaffed);
assert.equal(unstaffedState.entries.length, 0);
assert.ok(
  unstaffedState.unplaced[0].reason.includes("lead lecturer"),
  "the reason asks for a lead lecturer",
);

// Fixed entries are copied and never overlapped ------------------------------
const fixedEntry: SchedulingEntry = {
  offering_id: null,
  lecturer_id: LECTURER_A,
  room_id: ROOM_SMALL,
  group_id: GROUP_1,
  day_of_week: 1,
  starts_at: "08:00:00",
  ends_at: "10:00:00",
};
const withFixed = baseInput({
  offerings: [offering("eeeeeeee-0001", { demand_minutes: 60 })],
  fixed: [fixedEntry],
});
const fixedState = runAll(withFixed);
const copied = fixedState.entries.find((entry) => entry.is_fixed);
assert.ok(copied, "the fixed entry is copied into the draft");
assertNoOverlaps(fixedState.entries);

// Published entries outside the scope constrain the plan ---------------------
const outsideEntry: SchedulingEntry = {
  offering_id: "ffffffff-0001",
  lecturer_id: LECTURER_A,
  room_id: ROOM_SMALL,
  group_id: GROUP_1,
  day_of_week: 2,
  starts_at: "08:00:00",
  ends_at: "10:00:00",
};
const withOutside = baseInput({
  offerings: [offering("eeeeeeee-0002", { demand_minutes: 120, group_ids: [GROUP_1] })],
  existing: [outsideEntry],
});
const outsideState = runAll(withOutside);
assert.equal(outsideState.unplaced.length, 0, "the offering can move around the kept entry");
assertNoOverlaps([...outsideState.entries, outsideEntry as ScheduledBlock]);
assert.ok(
  outsideState.entries.every(
    (entry) =>
      entry.day_of_week !== 2 ||
      minutes(entry.starts_at) >= minutes(outsideEntry.ends_at),
  ),
  "no generated entry overlaps the kept published entry",
);

console.log("scheduling engine: all assertions passed");
