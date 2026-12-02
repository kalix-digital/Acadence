/**
 * Timetable generation engine (Phase 8).
 *
 * Pure and deterministic: the same input and seed always produce the same
 * plan. The caller loads the offerings, rooms, availability and fixed entries,
 * persists the input snapshot with the seed (FR-GEN-004), then advances the
 * engine in resumable chunks (FR-GEN-005). Nothing here touches the database,
 * so `scripts/scheduling-test.ts` can exercise it directly.
 *
 * Constraint policy (PRD "G", SRS FR-GEN-001 … 003):
 *   hard: lecturer, room and group overlap, room capacity, room suitability,
 *         room availability, lecturer availability, working days and hours,
 *         fixed entries, existing published entries outside the scope
 *   soft: spreading sessions across days, gaps in a group's day, compact
 *         lecturer days, right-sized rooms. Soft criteria only change the
 *         score; they never make a placement infeasible. The weights are
 *         fixed and documented (OQ-050) because no preferred-slot data exists.
 *
 * Weekly demand (OQ-045): an offering asks for its lead lecturer's contact
 * hours, else its course units as hours, split into blocks of at most two
 * hours. One entry is written per linked student group with the lead lecturer
 * (OQ-049); an offering with no lecturer is reported as unplaced instead of
 * producing an unstaffed class.
 */

export const ENGINE_VERSION = "ts-greedy-1";

export type SchedulingSettings = {
  working_days: number[];
  slot_minutes: number;
  day_starts_at: string;
  day_ends_at: string;
  default_max_contact_hours: number;
};

export type AvailabilityWindow = {
  day_of_week: number;
  opens_at: string;
  closes_at: string;
};

export type SchedulingOffering = {
  id: string;
  label: string;
  course_code: string;
  course_title: string;
  department_id: string;
  expected_size: number | null;
  required_room_type: string;
  required_features: string[];
  lecturer_id: string | null;
  group_ids: string[];
  demand_minutes: number;
};

export type SchedulingRoom = {
  id: string;
  name: string;
  code: string;
  capacity: number;
  room_type: string;
  archived_at: string | null;
  features: string[];
};

export type SchedulingLecturer = {
  id: string;
  name: string;
  availability: AvailabilityWindow[];
};

export type SchedulingGroup = {
  id: string;
  name: string;
  code: string;
};

export type SchedulingEntry = {
  offering_id: string | null;
  lecturer_id: string | null;
  room_id: string | null;
  group_id: string | null;
  day_of_week: number;
  starts_at: string;
  ends_at: string;
};

export type SchedulingInput = {
  semester_id: string;
  settings: SchedulingSettings;
  offerings: SchedulingOffering[];
  rooms: SchedulingRoom[];
  lecturers: SchedulingLecturer[];
  groups: SchedulingGroup[];
  /** Published entries outside the generated scope; immovable, never emitted. */
  existing: SchedulingEntry[];
  /** Fixed published entries inside the scope; immovable and copied forward. */
  fixed: SchedulingEntry[];
  roomAvailability: {
    room_id: string;
    day_of_week: number;
    opens_at: string;
    closes_at: string;
  }[];
  lecturerAvailability: {
    lecturer_id: string;
    day_of_week: number;
    opens_at: string;
    closes_at: string;
  }[];
  seed: number;
};

export type ScheduledBlock = SchedulingEntry & { is_fixed?: boolean };

export type UnplacedOffering = {
  offering_id: string;
  label: string;
  reason: string;
  blocking: string[];
};

export type SchedulingState = {
  entries: ScheduledBlock[];
  unplaced: UnplacedOffering[];
  cursor: number;
  /** Draft title carried through the checkpoint to completion. */
  title?: string;
};

export type SchedulingScore = {
  total: number;
  weights: { spread: number; gaps: number; compactDays: number; roomFit: number };
  breakdown: { spread: number; gaps: number; compactDays: number; roomFit: number };
};

export type SchedulingStats = {
  offeringCount: number;
  placedOfferings: number;
  demandedMinutes: number;
  scheduledMinutes: number;
  blocks: number;
};

export type SchedulingResult = {
  entries: ScheduledBlock[];
  unplaced: UnplacedOffering[];
  score: SchedulingScore;
  stats: SchedulingStats;
};

const WEIGHTS = { spread: 0.35, gaps: 0.25, compactDays: 0.2, roomFit: 0.2 };
const MAX_BLOCKS_PER_OFFERING = 12;
const MAX_ATTEMPTS = 3;
const MIN_BLOCK_MINUTES = 30;

function minutes(value: string) {
  const [hour, minute] = value.split(":").map(Number);
  return (hour || 0) * 60 + (minute || 0);
}

function clock(value: number) {
  const bounded = Math.max(0, Math.min(value, 24 * 60 - 1));
  const hour = Math.floor(bounded / 60);
  const minute = bounded % 60;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function clamp(value: number, min = 0, max = 100) {
  return Math.max(min, Math.min(max, value));
}

function round(value: number, digits = 1) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

/** Stable 32-bit string hash; also used for seeded jitter. */
function hash(value: string) {
  let result = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    result ^= value.charCodeAt(index);
    result = Math.imul(result, 16777619);
  }
  return result >>> 0;
}

function jitter(seed: number, ...parts: (string | number)[]) {
  return (hash(`${seed}:${parts.join(":")}`) % 1000) / 1000;
}

/** Weekly teaching demand in minutes, before it is split into blocks. */
export function weeklyDemandMinutes(contactHours: number | null, units: number | null) {
  const hours = contactHours !== null && contactHours > 0 ? contactHours : units ?? 1;
  return Math.max(MIN_BLOCK_MINUTES, Math.round(hours * 60));
}

/**
 * Splits demand into teaching blocks no longer than two hours, avoiding a
 * tiny trailing block: 90 minutes on a 60-minute grid becomes 60 + 30, and
 * 120 minutes stays one two-hour session.
 */
export function blockDurations(demandMinutes: number, slotMinutes: number) {
  const size = Math.min(Math.max(MIN_BLOCK_MINUTES, Math.floor(slotMinutes) || 60), 120);
  let remaining = Math.max(MIN_BLOCK_MINUTES, Math.round(demandMinutes));
  const durations: number[] = [];

  while (remaining > 0 && durations.length < MAX_BLOCKS_PER_OFFERING) {
    if (remaining <= size + MIN_BLOCK_MINUTES / 2) {
      durations.push(remaining);
      break;
    }
    durations.push(size);
    remaining -= size;
  }

  return durations;
}

function settingsWithDefaults(settings: SchedulingSettings): SchedulingSettings {
  return {
    working_days:
      settings.working_days && settings.working_days.length > 0
        ? [...settings.working_days].filter((day) => day >= 1 && day <= 7).sort((a, b) => a - b)
        : [1, 2, 3, 4, 5],
    slot_minutes: settings.slot_minutes || 60,
    day_starts_at: settings.day_starts_at || "08:00",
    day_ends_at: settings.day_ends_at || "18:00",
    default_max_contact_hours: settings.default_max_contact_hours || 20,
  };
}

function offeringDurationBlocks(offering: SchedulingOffering, settings: SchedulingSettings) {
  return blockDurations(offering.demand_minutes, settings.slot_minutes);
}

function eligibleRooms(offering: SchedulingOffering, rooms: SchedulingRoom[]) {
  const size = offering.expected_size ?? 0;
  const features = new Set(offering.required_features ?? []);

  return rooms.filter((room) => {
    if (room.archived_at) return false;
    if (size > 0 && room.capacity < size) return false;
    if (offering.required_room_type && room.room_type !== offering.required_room_type) return false;
    for (const feature of features) {
      if (!room.features.includes(feature)) return false;
    }
    return true;
  });
}

function orderOfferings(offerings: SchedulingOffering[], rooms: SchedulingRoom[], seed: number) {
  return [...offerings].sort((left, right) => {
    const leftRooms = eligibleRooms(left, rooms).length;
    const rightRooms = eligibleRooms(right, rooms).length;
    if (leftRooms !== rightRooms) return leftRooms - rightRooms;

    const leftBlocks = blockDurations(left.demand_minutes, 60).length;
    const rightBlocks = blockDurations(right.demand_minutes, 60).length;
    if (leftBlocks !== rightBlocks) return rightBlocks - leftBlocks;

    if (left.group_ids.length !== right.group_ids.length) {
      return right.group_ids.length - left.group_ids.length;
    }

    const leftJitter = jitter(seed, left.id);
    const rightJitter = jitter(seed, right.id);
    if (leftJitter !== rightJitter) return leftJitter - rightJitter;
    return left.id.localeCompare(right.id);
  });
}

function overlaps(entry: SchedulingEntry, day: number, start: number, end: number) {
  return (
    entry.day_of_week === day && minutes(entry.starts_at) < end && start < minutes(entry.ends_at)
  );
}

function collides(
  entries: SchedulingBlock[],
  roomId: string,
  lecturerId: string | null,
  groupId: string | null,
  day: number,
  start: number,
  end: number,
) {
  return entries.some((entry) => {
    if (!overlaps(entry, day, start, end)) return false;
    if (entry.room_id === roomId) return true;
    if (lecturerId && entry.lecturer_id === lecturerId) return true;
    if (groupId && entry.group_id === groupId) return true;
    return false;
  });
}

type SchedulingBlock = SchedulingEntry & { is_fixed?: boolean };

function windowsFor(
  windows: AvailabilityWindow[],
  day: number,
) {
  return windows.filter((window) => window.day_of_week === day);
}

function fitsAnyWindow(windows: AvailabilityWindow[], start: number, end: number) {
  return windows.some(
    (window) => minutes(window.opens_at) <= start && minutes(window.closes_at) >= end,
  );
}

function lecturerWindows(
  lecturerId: string | null,
  lecturers: SchedulingLecturer[],
  availability: { lecturer_id: string; day_of_week: number; opens_at: string; closes_at: string }[],
) {
  if (!lecturerId) return [];
  const declared = availability.filter((window) => window.lecturer_id === lecturerId);
  if (declared.length > 0) return declared;
  return lecturers.find((lecturer) => lecturer.id === lecturerId)?.availability ?? [];
}

function roomWindows(
  roomId: string,
  availability: { room_id: string; day_of_week: number; opens_at: string; closes_at: string }[],
) {
  return availability.filter((window) => window.room_id === roomId);
}

function groupGapMinutes(entries: SchedulingBlock[], groupId: string | null, day: number) {
  const blocks = entries
    .filter((entry) => entry.group_id === groupId && entry.day_of_week === day)
    .map((entry) => ({ start: minutes(entry.starts_at), end: minutes(entry.ends_at) }))
    .sort((left, right) => left.start - right.start);

  let gap = 0;
  for (let index = 1; index < blocks.length; index += 1) {
    gap += Math.max(0, blocks[index].start - blocks[index - 1].end);
  }
  return gap;
}

function lecturerGapMinutes(entries: SchedulingBlock[], lecturerId: string | null, day: number) {
  const blocks = entries
    .filter((entry) => entry.lecturer_id === lecturerId && entry.day_of_week === day)
    .map((entry) => ({ start: minutes(entry.starts_at), end: minutes(entry.ends_at) }))
    .sort((left, right) => left.start - right.start);

  let gap = 0;
  for (let index = 1; index < blocks.length; index += 1) {
    gap += Math.max(0, blocks[index].start - blocks[index - 1].end);
  }
  return gap;
}

type Candidate = {
  day: number;
  start: number;
  end: number;
  room: SchedulingRoom;
  cost: number;
};

type PlacementContext = {
  input: SchedulingInput;
  settings: SchedulingSettings;
  offering: SchedulingOffering;
  groupId: string | null;
  entries: SchedulingBlock[];
  dayOrder: number[];
  attempt: number;
};

function chooseCandidate(context: PlacementContext, duration: number): Candidate | null {
  const { input, settings, offering, groupId, entries, dayOrder } = context;
  const size = offering.expected_size ?? 0;
  const rooms = eligibleRooms(offering, input.rooms);
  if (rooms.length === 0) return null;

  const lecturerId = offering.lecturer_id;
  const lecturer = lecturerWindows(lecturerId, input.lecturers, input.lecturerAvailability);
  const dayStart = minutes(settings.day_starts_at);
  const dayEnd = minutes(settings.day_ends_at);
  const step = Math.max(15, settings.slot_minutes || 60);
  let best: Candidate | null = null;

  for (let dayIndex = 0; dayIndex < dayOrder.length; dayIndex += 1) {
    const day = dayOrder[dayIndex];
    const lWindows = windowsFor(lecturer, day);

    for (let start = dayStart; start + duration <= dayEnd; start += step) {
      if (lecturerId && lecturer.length > 0 && !fitsAnyWindow(lWindows, start, start + duration)) {
        continue;
      }

      for (const room of rooms) {
        const windows = roomWindows(room.id, input.roomAvailability);
        const dayWindows = windowsFor(windows, day);
        if (dayWindows.length === 0) continue;
        if (!fitsAnyWindow(dayWindows, start, start + duration)) continue;
        if (collides(entries, room.id, lecturerId, groupId, day, start, start + duration)) continue;

        const sameDay = entries.some(
          (entry) =>
            entry.offering_id === offering.id &&
            entry.group_id === groupId &&
            entry.day_of_week === day,
        );
        const groupGapBefore = groupGapMinutes(entries, groupId, day);
        const lecturerGapBefore = lecturerGapMinutes(entries, lecturerId, day);

        const probe: SchedulingBlock = {
          offering_id: offering.id,
          lecturer_id: lecturerId,
          room_id: room.id,
          group_id: groupId,
          day_of_week: day,
          starts_at: clock(start),
          ends_at: clock(start + duration),
        };
        const nextEntries = [...entries, probe];
        const gapPenalty =
          (groupGapMinutes(nextEntries, groupId, day) - groupGapBefore) * 1.4 +
          (lecturerGapMinutes(nextEntries, lecturerId, day) - lecturerGapBefore) * 1.0;
        const lecturerTeachesThatDay =
          lecturerId !== null &&
          entries.some((entry) => entry.lecturer_id === lecturerId && entry.day_of_week === day);

        const capacityPenalty =
          size > 0 ? Math.max(0, room.capacity - size) * 0.6 : room.capacity * 0.02;
        const cost =
          dayIndex * 6 +
          (sameDay ? 320 : 0) +
          gapPenalty +
          capacityPenalty +
          (start - dayStart) / 12 +
          (lecturerTeachesThatDay ? -25 : 0) +
          jitter(input.seed, offering.id, groupId ?? "none", day, start) * 20;

        if (!best || cost < best.cost) {
          best = { day, start, end: start + duration, room, cost };
        }
      }
    }
  }

  return best;
}

function rotateDays(days: number[], attempt: number) {
  if (days.length === 0) return [];
  const offset = attempt % days.length;
  return [...days.slice(offset), ...days.slice(0, offset)];
}

function attemptOffering(
  input: SchedulingInput,
  settings: SchedulingSettings,
  offering: SchedulingOffering,
  entries: SchedulingBlock[],
  attempt: number,
) {
  if (!offering.lecturer_id) {
    return {
      ok: false as const,
      reason: "No lead lecturer is assigned to this offering.",
      blocking: [
        "Assign a lead lecturer, or unassign the offering until a lecturer is available.",
      ],
    };
  }

  const rooms = eligibleRooms(offering, input.rooms);
  if (rooms.length === 0) {
    return {
      ok: false as const,
      reason: "No room matches this offering's capacity and suitability requirements.",
      blocking: [
        `Needs ${offering.expected_size ?? "unspecified"} seats and a ${
          offering.required_room_type || "suitable"
        } room${
          offering.required_features.length > 0
            ? ` with ${offering.required_features.join(", ")}`
            : ""
        }.`,
        input.rooms.length === 0
          ? "The institution has no rooms yet."
          : "Every room fails at least one of those requirements.",
      ],
    };
  }

  const durations = offeringDurationBlocks(offering, settings);
  const groups = offering.group_ids.length > 0 ? offering.group_ids : [null];
  const dayOrder = rotateDays(settings.working_days, attempt);
  const placed: SchedulingBlock[] = [];
  const probeEntries = [...entries];

  for (const groupId of groups) {
    for (let index = 0; index < durations.length; index += 1) {
      const duration = durations[index];
      const candidate = chooseCandidate(
        {
          input,
          settings,
          offering,
          groupId,
          entries: probeEntries,
          dayOrder,
          attempt,
        },
        duration,
      );

      if (!candidate) {
        return {
          ok: false as const,
          reason: "No slot satisfies the hard constraints.",
          blocking: diagnose(input, settings, offering, probeEntries, groupId, duration),
        };
      }

      const block: SchedulingBlock = {
        offering_id: offering.id,
        lecturer_id: offering.lecturer_id,
        room_id: candidate.room.id,
        group_id: groupId,
        day_of_week: candidate.day,
        starts_at: clock(candidate.start),
        ends_at: clock(candidate.end),
      };
      placed.push(block);
      probeEntries.push(block);
    }
  }

  return { ok: true as const, blocks: placed };
}

/**
 * Names the concrete reasons a placement failed, so the run screen and the
 * unplaced list can report blocking constraints (FR-GEN-002) instead of a
 * generic failure.
 */
function diagnose(
  input: SchedulingInput,
  settings: SchedulingSettings,
  offering: SchedulingOffering,
  entries: SchedulingBlock[],
  groupId: string | null,
  duration: number,
) {
  const reasons: string[] = [];
  const rooms = eligibleRooms(offering, input.rooms);
  const dayStart = minutes(settings.day_starts_at);
  const dayEnd = minutes(settings.day_ends_at);
  const step = Math.max(15, settings.slot_minutes || 60);
  const lecturer = lecturerWindows(offering.lecturer_id, input.lecturers, input.lecturerAvailability);

  if (lecturer.length > 0) {
    const fits = settings.working_days.some((day) =>
      windowsFor(lecturer, day).some(
        (window) =>
          minutes(window.closes_at) - Math.max(minutes(window.opens_at), dayStart) >= duration,
      ),
    );
    if (!fits) {
      reasons.push(
        `The lead lecturer's availability leaves no ${duration}-minute window on a teaching day.`,
      );
    }
  }

  const roomSlots = rooms.some((room) =>
    settings.working_days.some((day) => {
      const windows = windowsFor(roomWindows(room.id, input.roomAvailability), day);
      return windows.some(
        (window) =>
          minutes(window.closes_at) - Math.max(minutes(window.opens_at), dayStart) >= duration,
      );
    }),
  );
  if (!roomSlots) {
    reasons.push("No suitable room has an availability window long enough for a session.");
  }

  let roomAndLecturerSlots = 0;
  let groupBlockedSlots = 0;
  for (const day of settings.working_days) {
    for (let start = dayStart; start + duration <= dayEnd; start += step) {
      const windows = windowsFor(lecturer, day);
      if (offering.lecturer_id && lecturer.length > 0 && !fitsAnyWindow(windows, start, start + duration)) {
        continue;
      }
      for (const room of rooms) {
        const dayWindows = windowsFor(roomWindows(room.id, input.roomAvailability), day);
        if (!fitsAnyWindow(dayWindows, start, start + duration)) continue;
        roomAndLecturerSlots += 1;
        if (
          collides(entries, room.id, offering.lecturer_id, groupId, day, start, start + duration)
        ) {
          groupBlockedSlots += 1;
        }
      }
    }
  }

  if (roomAndLecturerSlots === 0) {
    reasons.push("No combination of teaching day, room window and lecturer window fits a session.");
  } else if (groupBlockedSlots >= roomAndLecturerSlots) {
    reasons.push(
      groupId
        ? "The student group is already booked in every slot that fits its room and lecturer."
        : "Every slot that fits the room and lecturer is already taken.",
    );
  } else {
    reasons.push("The remaining slots clash with entries already placed for this scope.");
  }

  const offeredBlocks = offeringDurationBlocks(offering, settings).length;
  if (offeredBlocks > settings.working_days.length) {
    reasons.push(
      `The weekly demand needs ${offeredBlocks} sessions, so some days must carry more than one.`,
    );
  }

  return reasons.slice(0, 3);
}

export function emptySchedulingState(input: SchedulingInput): SchedulingState {
  return {
    entries: input.fixed.map((entry) => ({ ...entry, is_fixed: true })),
    unplaced: [],
    cursor: 0,
  };
}

/**
 * Schedules the next `offeringBudget` offerings in the deterministic order.
 * Re-running with the returned state and the same input continues exactly
 * where the previous chunk stopped, which is what makes a long run resumable
 * without a background worker.
 */
export function scheduleChunk(
  input: SchedulingInput,
  state: SchedulingState,
  offeringBudget = 20,
): SchedulingState {
  const settings = settingsWithDefaults(input.settings);
  const ordered = orderOfferings(input.offerings, input.rooms, input.seed);
  const entries = [...state.entries];
  // Published entries outside the scope are immovable constraints but are not
  // part of the generated draft, so they occupy the grid without being
  // emitted into the result.
  const occupied: SchedulingBlock[] = [...input.existing, ...entries];
  const unplaced = [...state.unplaced];
  let cursor = Math.max(0, Math.min(state.cursor, ordered.length));
  let budget = Math.max(1, Math.floor(offeringBudget));

  while (cursor < ordered.length && budget > 0) {
    const offering = ordered[cursor];
    let placement: ReturnType<typeof attemptOffering> | null = null;

    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
      placement = attemptOffering(input, settings, offering, occupied, attempt);
      if (placement.ok) break;
    }

    if (placement && placement.ok) {
      entries.push(...placement.blocks);
      occupied.push(...placement.blocks);
    } else if (placement) {
      unplaced.push({
        offering_id: offering.id,
        label: offering.label,
        reason: placement.reason,
        blocking: placement.blocking,
      });
    }

    cursor += 1;
    budget -= 1;
  }

  return { entries, unplaced, cursor };
}

export function schedulingProgress(input: SchedulingInput, state: SchedulingState) {
  const total = input.offerings.length;
  if (total === 0) return 100;
  return Math.min(99, Math.round((Math.min(state.cursor, total) / total) * 100));
}

export function computeSchedulingScore(
  input: SchedulingInput,
  entries: SchedulingBlock[],
): SchedulingScore {
  const settings = settingsWithDefaults(input.settings);
  const workingDays = settings.working_days.length || 5;
  const scheduled = entries.filter((entry) => !entry.is_fixed && entry.offering_id);

  const blocksByOffering = new Map<string, { blocks: number; days: Set<number> }>();
  for (const entry of scheduled) {
    const key = `${entry.offering_id}:${entry.group_id ?? "none"}`;
    const accumulator = blocksByOffering.get(key) ?? { blocks: 0, days: new Set<number>() };
    accumulator.blocks += 1;
    accumulator.days.add(entry.day_of_week);
    blocksByOffering.set(key, accumulator);
  }

  let spreadScore = 0;
  if (blocksByOffering.size > 0) {
    let total = 0;
    for (const accumulator of blocksByOffering.values()) {
      const target = Math.min(accumulator.blocks, workingDays);
      total += clamp(accumulator.days.size / Math.max(1, target), 0, 1);
    }
    spreadScore = (total / blocksByOffering.size) * 100;
  }

  const groupDays = new Map<string, SchedulingBlock[]>();
  for (const entry of entries) {
    const key = `${entry.group_id ?? entry.offering_id ?? "none"}:${entry.day_of_week}`;
    const list = groupDays.get(key) ?? [];
    list.push(entry);
    groupDays.set(key, list);
  }
  let gapMinutes = 0;
  for (const list of groupDays.values()) {
    const sorted = [...list].sort((left, right) => minutes(left.starts_at) - minutes(right.starts_at));
    for (let index = 1; index < sorted.length; index += 1) {
      gapMinutes += Math.max(0, minutes(sorted[index].starts_at) - minutes(sorted[index - 1].ends_at));
    }
  }
  const gapCapacity = Math.max(60, entries.length * Math.max(60, settings.slot_minutes));
  const gapScore = 100 * (1 - clamp(gapMinutes / gapCapacity, 0, 1));

  const lecturerDays = new Map<string, Set<number>>();
  for (const entry of entries) {
    if (!entry.lecturer_id) continue;
    const days = lecturerDays.get(entry.lecturer_id) ?? new Set<number>();
    days.add(entry.day_of_week);
    lecturerDays.set(entry.lecturer_id, days);
  }
  let compactTotal = 0;
  for (const days of lecturerDays.values()) {
    const penalty = workingDays > 1 ? (days.size - 1) / (workingDays - 1) : 0;
    compactTotal += clamp(1 - penalty, 0, 1);
  }
  const compactScore = lecturerDays.size > 0 ? (compactTotal / lecturerDays.size) * 100 : 100;

  const offeringsById = new Map(input.offerings.map((offering) => [offering.id, offering]));
  let fitTotal = 0;
  let fitCount = 0;
  for (const entry of scheduled) {
    const offering = entry.offering_id ? offeringsById.get(entry.offering_id) : undefined;
    const room = input.rooms.find((row) => row.id === entry.room_id);
    const size = offering?.expected_size ?? 0;
    if (!room || size <= 0) continue;
    fitTotal += clamp(size / Math.max(1, room.capacity), 0, 1);
    fitCount += 1;
  }
  const roomFitScore = fitCount > 0 ? (fitTotal / fitCount) * 100 : 100;

  const breakdown = {
    spread: round(spreadScore),
    gaps: round(gapScore),
    compactDays: round(compactScore),
    roomFit: round(roomFitScore),
  };
  const total =
    breakdown.spread * WEIGHTS.spread +
    breakdown.gaps * WEIGHTS.gaps +
    breakdown.compactDays * WEIGHTS.compactDays +
    breakdown.roomFit * WEIGHTS.roomFit;

  return { total: round(total), weights: WEIGHTS, breakdown };
}

export function buildSchedulingResult(
  input: SchedulingInput,
  state: SchedulingState,
): SchedulingResult {
  const scheduledMinutes = state.entries
    .filter((entry) => !entry.is_fixed)
    .reduce((total, entry) => total + Math.max(0, minutes(entry.ends_at) - minutes(entry.starts_at)), 0);
  const demandedMinutes = input.offerings.reduce((total, offering) => total + offering.demand_minutes, 0);

  return {
    entries: state.entries,
    unplaced: state.unplaced,
    score: computeSchedulingScore(input, state.entries),
    stats: {
      offeringCount: input.offerings.length,
      placedOfferings: input.offerings.length - state.unplaced.length,
      demandedMinutes,
      scheduledMinutes,
      blocks: state.entries.filter((entry) => !entry.is_fixed).length,
    },
  };
}

/** Deterministic seed in the range `scheduling_runs.seed` accepts. */
export function seedFrom(value: string) {
  return hash(value) % 2_147_483_647;
}
