/**
 * Conflict detection engine (Phase 7).
 *
 * Everything here is pure and runs on the server: the caller loads the
 * candidate timetable, its rooms, features, availability windows and calendar
 * weeks, then stores or displays the returned report. No client result is
 * trusted — publication recomputes the report from the database (FR-CONF-007).
 *
 * The module deliberately has no runtime imports, so `scripts/conflict-test.ts`
 * can exercise it directly with Node's type stripping.
 *
 * Severity policy (FR-CONF-005):
 *   hard, always: room/lecturer/group overlap, capacity, room availability,
 *                 working days and hours, exam-period occurrence, archived
 *                 reference, lecturer unavailability
 *   hard, by institution setting: room suitability, weekly lecturer workload
 *   everything else: warning
 */

export type ConflictKind =
  | "lecturer_overlap"
  | "room_overlap"
  | "group_overlap"
  | "capacity"
  | "suitability"
  | "availability"
  | "lecturer_unavailable"
  | "workload"
  | "hours"
  | "calendar"
  | "reference";

export type ConflictSeverity = "critical" | "high" | "medium" | "low";

export type ConflictEntry = {
  id: string;
  label: string;
  offering_id: string | null;
  lecturer_id: string | null;
  room_id: string | null;
  group_id: string | null;
  day_of_week: number;
  starts_at: string;
  ends_at: string;
};

export type TimetableWeek = {
  startsOn: string;
  endsOn: string;
  holiday: string | null;
};

export type ConflictContext = {
  entries: ConflictEntry[];
  weeks: TimetableWeek[];
  rooms: {
    id: string;
    name: string;
    code: string;
    capacity: number;
    room_type: string;
    archived_at: string | null;
  }[];
  offerings: {
    id: string;
    course_id: string;
    expected_size: number | null;
    archived_at: string | null;
  }[];
  courses: {
    id: string;
    code: string;
    title: string;
    required_room_type: string;
    required_features: string[];
    archived_at: string | null;
  }[];
  roomFeatures: { room_id: string; name: string }[];
  lecturers: { id: string; name: string; archived_at: string | null }[];
  groups: { id: string; name: string; code: string }[];
  lecturerAvailability: {
    lecturer_id: string;
    day_of_week: number;
    opens_at: string;
    closes_at: string;
    archived_at: string | null;
  }[];
  roomAvailability: {
    room_id: string;
    day_of_week: number;
    opens_at: string;
    closes_at: string;
    archived_at: string | null;
  }[];
  /**
   * Effective weekly limit per lecturer, already resolved from the lecturer,
   * faculty and institution overrides (Phase 9). Missing entries fall back to
   * `settings.default_max_contact_hours`.
   */
  lecturerLimits: { lecturer_id: string; max_contact_hours: number }[];
  settings: {
    working_days: number[];
    day_starts_at: string;
    day_ends_at: string;
    allow_teaching_in_exams: boolean;
    default_max_contact_hours: number;
    suitability_is_hard: boolean;
    workload_is_hard: boolean;
  };
  semester: { exam_starts_on: string | null; exam_ends_on: string | null };
};

export type ConflictSuggestion = {
  action: "move_room" | "move_slot" | "split_group" | "reassign_load";
  label: string;
  impact: string;
};

export type TimetableConflict = {
  id: string;
  kind: ConflictKind;
  severity: ConflictSeverity;
  hard: boolean;
  entryIds: string[];
  title: string;
  explanation: string;
  suggestions: ConflictSuggestion[];
};

export type ConflictReport = {
  generatedAt: string;
  checkedEntries: number;
  hardCount: number;
  warningCount: number;
  bySeverity: Record<ConflictSeverity, number>;
  conflicts: TimetableConflict[];
  blocking: boolean;
};

const WEEKDAYS = ["", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const MAX_SUGGESTIONS = 3;
const SLOT_STEP_MINUTES = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

const SEVERITY_ORDER: Record<ConflictSeverity, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
};

function minutes(value: string) {
  const [hour, minute] = value.split(":").map(Number);
  return hour * 60 + minute;
}

function hhmm(value: string) {
  return value.slice(0, 5);
}

function slot(start: number, end: number) {
  const show = (value: number) =>
    `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;
  return `${show(start)}–${show(end)}`;
}

function sameSlot(a: ConflictEntry, day: number, start: number, end: number) {
  return a.day_of_week === day && minutes(a.starts_at) < end && start < minutes(a.ends_at);
}

function parseDate(value: string) {
  return new Date(`${value}T00:00:00Z`);
}

function iso(date: Date) {
  return date.toISOString().slice(0, 10);
}

/** Union of windows that apply on a day, ignoring archived rows. */
function windowsFor<T extends { day_of_week: number; opens_at: string; closes_at: string; archived_at: string | null }>(
  windows: T[],
  day: number,
) {
  return windows.filter((window) => window.day_of_week === day && window.archived_at === null);
}

function fitsWindows(
  windows: { opens_at: string; closes_at: string }[],
  start: number,
  end: number,
) {
  return windows.some(
    (window) => minutes(window.opens_at) <= start && minutes(window.closes_at) >= end,
  );
}

type Engine = {
  context: ConflictContext;
  entryById: Map<string, ConflictEntry>;
  roomById: Map<string, ConflictContext["rooms"][number]>;
  offeringById: Map<string, ConflictContext["offerings"][number]>;
  courseById: Map<string, ConflictContext["courses"][number]>;
  lecturerById: Map<string, ConflictContext["lecturers"][number]>;
  featuresByRoom: Map<string, string[]>;
  conflicts: TimetableConflict[];
  reportedPairs: Set<string>;
};

function labelOf(engine: Engine, entry: ConflictEntry) {
  return entry.label || "Entry";
}

function lecturerLabel(engine: Engine, entry: ConflictEntry) {
  const lecturer = entry.lecturer_id ? engine.lecturerById.get(entry.lecturer_id) : undefined;
  return lecturer?.name ?? "no lecturer";
}

function groupLabel(engine: Engine, entry: ConflictEntry) {
  const group = entry.group_id ? engine.context.groups.find((row) => row.id === entry.group_id) : null;
  return group ? `${group.code} · ${group.name}` : "no student group";
}

function courseOf(engine: Engine, entry: ConflictEntry) {
  if (!entry.offering_id) return null;
  const offering = engine.offeringById.get(entry.offering_id);
  if (!offering) return null;
  return engine.courseById.get(offering.course_id) ?? null;
}

function expectedSize(engine: Engine, entry: ConflictEntry) {
  if (!entry.offering_id) return null;
  return engine.offeringById.get(entry.offering_id)?.expected_size ?? null;
}

function add(
  engine: Engine,
  input: Omit<TimetableConflict, "id"> & { id?: string },
) {
  const entryIds = [...input.entryIds].sort();
  const id = input.id ?? `${input.kind}:${entryIds.join(":")}:${input.title}`;
  if (engine.conflicts.some((conflict) => conflict.id === id)) return;
  engine.conflicts.push({ ...input, id, entryIds });
}

// ---------------------------------------------------------------------------
// Feasibility helpers used by suggestions
// ---------------------------------------------------------------------------
function roomAvailable(
  engine: Engine,
  roomId: string,
  day: number,
  start: number,
  end: number,
) {
  const windows = windowsFor(
    engine.context.roomAvailability.filter((window) => window.room_id === roomId),
    day,
  );
  return windows.length > 0 && fitsWindows(windows, start, end);
}

function lecturerFits(
  engine: Engine,
  lecturerId: string | null,
  day: number,
  start: number,
  end: number,
) {
  if (!lecturerId) return true;
  const all = engine.context.lecturerAvailability.filter(
    (window) => window.lecturer_id === lecturerId && window.archived_at === null,
  );
  if (all.length === 0) return true; // No declared windows: unconstrained.
  return fitsWindows(windowsFor(all, day), start, end);
}

function slotFree(
  engine: Engine,
  entry: ConflictEntry,
  day: number,
  start: number,
  end: number,
) {
  return !engine.context.entries.some(
    (other) =>
      other.id !== entry.id &&
      ((entry.room_id && other.room_id === entry.room_id && sameSlot(other, day, start, end)) ||
        (entry.lecturer_id &&
          other.lecturer_id === entry.lecturer_id &&
          sameSlot(other, day, start, end)) ||
        (entry.group_id && other.group_id === entry.group_id && sameSlot(other, day, start, end))),
  );
}

function orderedDays(engine: Engine, entry: ConflictEntry) {
  const days = engine.context.settings.working_days
    .filter((day) => day >= 1 && day <= 7)
    .sort((a, b) => a - b);
  return [entry.day_of_week, ...days.filter((day) => day !== entry.day_of_week)];
}

function suggestSlots(engine: Engine, entry: ConflictEntry, reason: "general" | "lecturer") {
  const duration = minutes(entry.ends_at) - minutes(entry.starts_at);
  if (duration <= 0) return [];
  const dayStart = minutes(engine.context.settings.day_starts_at);
  const dayEnd = minutes(engine.context.settings.day_ends_at);
  const suggestions: ConflictSuggestion[] = [];

  for (const day of orderedDays(engine, entry)) {
    for (let start = dayStart; start + duration <= dayEnd; start += SLOT_STEP_MINUTES) {
      const end = start + duration;
      if (day === entry.day_of_week && start === minutes(entry.starts_at)) continue;

      const roomOk = entry.room_id
        ? roomAvailable(engine, entry.room_id, day, start, end)
        : true;
      const lecturerOk = lecturerFits(engine, entry.lecturer_id, day, start, end);
      if (!roomOk || !lecturerOk) continue;
      if (reason === "lecturer" && entry.lecturer_id) {
        const windows = windowsFor(
          engine.context.lecturerAvailability.filter(
            (window) => window.lecturer_id === entry.lecturer_id && window.archived_at === null,
          ),
          day,
        );
        if (windows.length === 0 || !fitsWindows(windows, start, end)) continue;
      }
      if (!slotFree(engine, entry, day, start, end)) continue;

      suggestions.push({
        action: "move_slot",
        label: `Move ${labelOf(engine, entry)} to ${WEEKDAYS[day]} ${slot(start, end)}`,
        impact:
          day === entry.day_of_week
            ? "Same day; keeps the room, lecturer and group."
            : "Keeps the room, lecturer and group; moves the class to another day.",
      });
      break;
    }
    if (suggestions.length >= MAX_SUGGESTIONS) break;
  }

  return suggestions.slice(0, MAX_SUGGESTIONS);
}

function suggestRooms(engine: Engine, entry: ConflictEntry, needSuitable: boolean) {
  const size = expectedSize(engine, entry);
  const course = courseOf(engine, entry);
  const start = minutes(entry.starts_at);
  const end = minutes(entry.ends_at);
  const suggestions: ConflictSuggestion[] = [];

  for (const room of engine.context.rooms) {
    if (room.id === entry.room_id || room.archived_at) continue;
    if (size && room.capacity < size) continue;
    if (needSuitable && course) {
      if (course.required_room_type && room.room_type !== course.required_room_type) continue;
      const features = new Set(engine.featuresByRoom.get(room.id) ?? []);
      if (course.required_features.some((name) => !features.has(name))) continue;
    }
    if (!roomAvailable(engine, room.id, entry.day_of_week, start, end)) continue;
    const free = !engine.context.entries.some(
      (other) =>
        other.id !== entry.id &&
        other.room_id === room.id &&
        sameSlot(other, entry.day_of_week, start, end),
    );
    if (!free) continue;

    suggestions.push({
      action: "move_room",
      label: `Move ${labelOf(engine, entry)} to ${room.code} · ${room.name}`,
      impact: `Same day and time; capacity ${room.capacity}${
        size ? ` for ${size} expected` : ""
      }.`,
    });
    if (suggestions.length >= MAX_SUGGESTIONS) break;
  }

  return suggestions;
}

// ---------------------------------------------------------------------------
// Per-entry checks
// ---------------------------------------------------------------------------
function checkEntry(engine: Engine, entry: ConflictEntry) {
  const { settings } = engine.context;
  const label = labelOf(engine, entry);
  const start = minutes(entry.starts_at);
  const end = minutes(entry.ends_at);

  if (end <= start) {
    add(engine, {
      kind: "hours",
      severity: "high",
      hard: true,
      entryIds: [entry.id],
      title: "End time is not after the start time",
      explanation: `${label} ends at or before it starts.`,
      suggestions: [],
    });
    return;
  }

  if (!settings.working_days.includes(entry.day_of_week)) {
    add(engine, {
      kind: "hours",
      severity: "high",
      hard: true,
      entryIds: [entry.id],
      title: "Scheduled on a non-teaching day",
      explanation: `${label} is on ${WEEKDAYS[entry.day_of_week]}, which the institution does not teach on.`,
      suggestions: [],
    });
  }

  if (start < minutes(settings.day_starts_at) || end > minutes(settings.day_ends_at)) {
    add(engine, {
      kind: "hours",
      severity: "high",
      hard: true,
      entryIds: [entry.id],
      title: "Outside the institution's teaching day",
      explanation: `${label} runs ${hhmm(entry.starts_at)}–${hhmm(entry.ends_at)}, outside ${hhmm(
        settings.day_starts_at,
      )}–${hhmm(settings.day_ends_at)}.`,
      suggestions: suggestSlots(engine, entry, "general"),
    });
  }

  // References
  if (entry.offering_id) {
    const offering = engine.offeringById.get(entry.offering_id);
    if (!offering) {
      add(engine, {
        kind: "reference",
        severity: "high",
        hard: true,
        entryIds: [entry.id],
        title: "Course offering no longer exists",
        explanation: `${label} points at a course offering that has been removed.`,
        suggestions: [],
      });
    } else if (offering.archived_at) {
      add(engine, {
        kind: "reference",
        severity: "high",
        hard: true,
        entryIds: [entry.id],
        title: "Course offering is archived",
        explanation: `${label} uses a course offering that is archived.`,
        suggestions: [],
      });
    }
  }

  const room = entry.room_id ? engine.roomById.get(entry.room_id) : undefined;
  if (entry.room_id && !room) {
    add(engine, {
      kind: "reference",
      severity: "high",
      hard: true,
      entryIds: [entry.id],
      title: "Room no longer exists",
      explanation: `${label} points at a room that has been removed.`,
      suggestions: [],
    });
  }

  if (room) {
    if (room.archived_at) {
      add(engine, {
        kind: "reference",
        severity: "high",
        hard: true,
        entryIds: [entry.id],
        title: "Room is archived",
        explanation: `${label} is in ${room.code} · ${room.name}, which is archived.`,
        suggestions: suggestRooms(engine, entry, false),
      });
    }

    const roomWindows = windowsFor(
      engine.context.roomAvailability.filter((window) => window.room_id === room.id),
      entry.day_of_week,
    );
    if (roomWindows.length === 0 || !fitsWindows(roomWindows, start, end)) {
      add(engine, {
        kind: "availability",
        severity: "high",
        hard: true,
        entryIds: [entry.id],
        title: "Room is not available then",
        explanation:
          roomWindows.length === 0
            ? `${label}: ${room.code} · ${room.name} has no availability window on ${WEEKDAYS[entry.day_of_week]} this semester.`
            : `${label}: ${room.code} · ${room.name} is not open for the whole ${hhmm(
                entry.starts_at,
              )}–${hhmm(entry.ends_at)} slot.`,
        suggestions: suggestRooms(engine, entry, false),
      });
    }

    const size = expectedSize(engine, entry);
    if (size && room.capacity < size) {
      add(engine, {
        kind: "capacity",
        severity: "high",
        hard: true,
        entryIds: [entry.id],
        title: "Room is too small",
        explanation: `${label} expects ${size} students but ${room.code} · ${room.name} seats ${room.capacity}.`,
        suggestions: suggestRooms(engine, entry, true),
      });
    }

    const course = courseOf(engine, entry);
    if (course) {
      const features = new Set(engine.featuresByRoom.get(room.id) ?? []);
      const missingFeatures = course.required_features.filter((name) => !features.has(name));
      const typeMismatch =
        Boolean(course.required_room_type) && room.room_type !== course.required_room_type;
      if (typeMismatch || missingFeatures.length > 0) {
        const reasons = [
          typeMismatch ? `needs a ${course.required_room_type.replace("_", " ")}` : "",
          missingFeatures.length > 0 ? `needs ${missingFeatures.join(", ")}` : "",
        ]
          .filter(Boolean)
          .join(" and ");
        add(engine, {
          kind: "suitability",
          severity: engine.context.settings.suitability_is_hard ? "high" : "low",
          hard: engine.context.settings.suitability_is_hard,
          entryIds: [entry.id],
          title: "Room is not suitable for the course",
          explanation: `${label} ${reasons}; ${room.code} · ${room.name} is a ${room.room_type.replace(
            "_",
            " ",
          )} with ${(engine.featuresByRoom.get(room.id) ?? []).join(", ") || "no recorded features"}.`,
          suggestions: suggestRooms(engine, entry, true),
        });
      }
    }
  }

  // Lecturer availability (only when windows are declared)
  if (entry.lecturer_id) {
    const all = engine.context.lecturerAvailability.filter(
      (window) => window.lecturer_id === entry.lecturer_id && window.archived_at === null,
    );
    if (all.length > 0) {
      const dayWindows = windowsFor(all, entry.day_of_week);
      if (dayWindows.length === 0 || !fitsWindows(dayWindows, start, end)) {
        add(engine, {
          kind: "lecturer_unavailable",
          severity: "high",
          hard: true,
          entryIds: [entry.id],
          title: "Lecturer is unavailable then",
          explanation: `${lecturerLabel(engine, entry)} has not declared availability for ${label} on ${WEEKDAYS[entry.day_of_week]} ${hhmm(entry.starts_at)}–${hhmm(entry.ends_at)}.`,
          suggestions: suggestSlots(engine, entry, "lecturer"),
        });
      }
    }
  }

  // Exam-period occurrences
  if (!settings.allow_teaching_in_exams && engine.context.semester.exam_starts_on && engine.context.semester.exam_ends_on) {
    const examStart = parseDate(engine.context.semester.exam_starts_on).getTime();
    const examEnd = parseDate(engine.context.semester.exam_ends_on).getTime();
    const collidingWeek = engine.context.weeks.find((week) => {
      if (week.holiday) return false;
      const date = new Date(parseDate(week.startsOn).getTime() + (entry.day_of_week - 1) * DAY_MS);
      const day = iso(date);
      if (day < week.startsOn || day > week.endsOn) return false;
      const time = parseDate(day).getTime();
      return time >= examStart && time <= examEnd;
    });
    if (collidingWeek) {
      add(engine, {
        kind: "calendar",
        severity: "high",
        hard: true,
        entryIds: [entry.id],
        title: "Teaching falls inside the examination period",
        explanation: `${label} has an occurrence in the examination period (week of ${collidingWeek.startsOn}).`,
        suggestions: [],
      });
    }
  }
}

// ---------------------------------------------------------------------------
// Pairwise overlaps
// ---------------------------------------------------------------------------
function checkOverlaps(engine: Engine) {
  const groups: { kind: ConflictKind; pick: (entry: ConflictEntry) => string | null }[] = [
    { kind: "room_overlap", pick: (entry) => entry.room_id },
    { kind: "lecturer_overlap", pick: (entry) => entry.lecturer_id },
    { kind: "group_overlap", pick: (entry) => entry.group_id },
  ];

  for (const group of groups) {
    const byKey = new Map<string, ConflictEntry[]>();
    for (const entry of engine.context.entries) {
      const key = group.pick(entry);
      if (!key) continue;
      const list = byKey.get(key) ?? [];
      list.push(entry);
      byKey.set(key, list);
    }

    for (const [key, list] of byKey) {
      for (let index = 0; index < list.length; index += 1) {
        for (let other = index + 1; other < list.length; other += 1) {
          const first = list[index];
          const second = list[other];
          if (!sameSlot(second, first.day_of_week, minutes(first.starts_at), minutes(first.ends_at))) {
            continue;
          }
          const pairKey = `${group.kind}:${[first.id, second.id].sort().join(":")}`;
          if (engine.reportedPairs.has(pairKey)) continue;
          engine.reportedPairs.add(pairKey);

          if (group.kind === "room_overlap") {
            const room = engine.roomById.get(key);
            add(engine, {
              kind: "room_overlap",
              severity: "critical",
              hard: true,
              entryIds: [first.id, second.id],
              title: "Room double-booked",
              explanation: `${labelOf(engine, first)} and ${labelOf(engine, second)} both use ${
                room ? `${room.code} · ${room.name}` : "the same room"
              } on ${WEEKDAYS[first.day_of_week]} ${slot(
                Math.max(minutes(first.starts_at), minutes(second.starts_at)),
                Math.min(minutes(first.ends_at), minutes(second.ends_at)),
              )}.`,
              suggestions: [
                ...suggestRooms(engine, second, true),
                ...suggestSlots(engine, second, "general"),
              ].slice(0, MAX_SUGGESTIONS),
            });
          } else if (group.kind === "lecturer_overlap") {
            const lecturer = engine.lecturerById.get(key);
            add(engine, {
              kind: "lecturer_overlap",
              severity: "critical",
              hard: true,
              entryIds: [first.id, second.id],
              title: "Lecturer double-booked",
              explanation: `${lecturer?.name ?? "The lecturer"} teaches ${
                labelOf(engine, first)
              } and ${labelOf(engine, second)} at the same time on ${
                WEEKDAYS[first.day_of_week]
              }.`,
              suggestions: suggestSlots(engine, second, "general"),
            });
          } else {
            add(engine, {
              kind: "group_overlap",
              severity: "critical",
              hard: true,
              entryIds: [first.id, second.id],
              title: "Student group double-booked",
              explanation: `${groupLabel(engine, first)} is expected in ${
                labelOf(engine, first)
              } and ${labelOf(engine, second)} at the same time on ${
                WEEKDAYS[first.day_of_week]
              }.`,
              suggestions: [
                ...suggestSlots(engine, second, "general"),
                {
                  action: "split_group" as const,
                  label: `Split ${groupLabel(engine, first)} across two sittings`,
                  impact: "Keeps both classes; each student attends one, so the cohort is no longer taught together.",
                },
              ].slice(0, MAX_SUGGESTIONS),
            });
          }
        }
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Weekly workload
// ---------------------------------------------------------------------------
function checkWorkload(engine: Engine) {
  const defaultLimit = engine.context.settings.default_max_contact_hours;
  const overrides = new Map(
    engine.context.lecturerLimits.map((limit) => [limit.lecturer_id, limit.max_contact_hours]),
  );

  const byLecturer = new Map<string, ConflictEntry[]>();
  for (const entry of engine.context.entries) {
    if (!entry.lecturer_id) continue;
    const list = byLecturer.get(entry.lecturer_id) ?? [];
    list.push(entry);
    byLecturer.set(entry.lecturer_id, list);
  }

  for (const [lecturerId, entries] of byLecturer) {
    const limit = overrides.get(lecturerId) ?? defaultLimit;
    if (!limit || limit <= 0) continue;

    const weeklyMinutes = entries.reduce(
      (total, entry) => total + Math.max(0, minutes(entry.ends_at) - minutes(entry.starts_at)),
      0,
    );
    if (weeklyMinutes <= limit * 60) continue;

    const lecturer = engine.lecturerById.get(lecturerId);
    const hours = Math.round((weeklyMinutes / 60) * 10) / 10;
    add(engine, {
      kind: "workload",
      severity: engine.context.settings.workload_is_hard ? "high" : "medium",
      hard: engine.context.settings.workload_is_hard,
      entryIds: entries.map((entry) => entry.id),
      title: "Weekly teaching load above the limit",
      explanation: `${lecturer?.name ?? "This lecturer"} is scheduled for ${hours} contact hours a week; the institution's limit is ${limit}.`,
      suggestions: [
        {
          action: "reassign_load",
          label: `Move ${Math.round((hours - limit) * 10) / 10} weekly hours to another lecturer`,
          impact: `Brings the load back to ${limit} hours without changing the grid for the other entries.`,
        },
        {
          action: "move_slot",
          label: "Spread sessions onto other days",
          impact: "Changing days does not reduce total hours; only reassignment or removal does.",
        },
      ],
    });
  }
}

// ---------------------------------------------------------------------------
// Public entry points
// ---------------------------------------------------------------------------
export function buildConflictReport(context: ConflictContext): ConflictReport {
  const engine: Engine = {
    context,
    entryById: new Map(context.entries.map((entry) => [entry.id, entry])),
    roomById: new Map(context.rooms.map((room) => [room.id, room])),
    offeringById: new Map(context.offerings.map((offering) => [offering.id, offering])),
    courseById: new Map(context.courses.map((course) => [course.id, course])),
    lecturerById: new Map(context.lecturers.map((lecturer) => [lecturer.id, lecturer])),
    featuresByRoom: new Map(),
    conflicts: [],
    reportedPairs: new Set(),
  };

  for (const feature of context.roomFeatures) {
    const list = engine.featuresByRoom.get(feature.room_id) ?? [];
    list.push(feature.name);
    engine.featuresByRoom.set(feature.room_id, list);
  }

  for (const entry of context.entries) checkEntry(engine, entry);
  checkOverlaps(engine);
  checkWorkload(engine);

  const conflicts = engine.conflicts.sort((a, b) => {
    if (a.hard !== b.hard) return a.hard ? -1 : 1;
    if (a.severity !== b.severity) return SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity];
    return a.title.localeCompare(b.title);
  });

  const bySeverity: Record<ConflictSeverity, number> = {
    critical: 0,
    high: 0,
    medium: 0,
    low: 0,
  };
  for (const conflict of conflicts) bySeverity[conflict.severity] += 1;

  const hardCount = conflicts.filter((conflict) => conflict.hard).length;

  return {
    generatedAt: new Date().toISOString(),
    checkedEntries: context.entries.length,
    hardCount,
    warningCount: conflicts.length - hardCount,
    bySeverity,
    conflicts,
    blocking: hardCount > 0,
  };
}

/** Kept for callers that only need the blocking issues. */
export function blockingConflicts(report: ConflictReport) {
  return report.conflicts.filter((conflict) => conflict.hard);
}
