/**
 * Minimal RFC 5545 writer for the personal calendar feed.
 *
 * Nothing here reads the database: the loader turns timetable rows and
 * calendar events into `FeedEvent`s, and this module turns those into text.
 * That keeps the serialiser testable without a Supabase project.
 */

export type FeedEvent =
  | {
      kind: "timed";
      uid: string;
      start: Date;
      end: Date;
      summary: string;
      description?: string | null;
      location?: string | null;
      /** HOLD notices stay in the feed but are marked tentative. */
      tentative?: boolean;
    }
  | {
      kind: "all-day";
      uid: string;
      /** Inclusive first day, ISO `YYYY-MM-DD`. */
      startDate: string;
      /** Inclusive last day, ISO `YYYY-MM-DD`; written as an exclusive end. */
      endDate: string;
      summary: string;
      description?: string | null;
      categories?: string[];
    };

const encoder = new TextEncoder();

/** RFC 5545 §3.1: no line longer than 75 octets, folded with a leading space. */
export function foldLine(line: string) {
  const out: string[] = [];
  let current = "";
  let bytes = 0;

  for (const char of line) {
    const size = encoder.encode(char).length;
    if (bytes + size > 75) {
      out.push(current);
      current = ` ${char}`;
      bytes = 1 + size;
    } else {
      current += char;
      bytes += size;
    }
  }

  out.push(current);
  return out.join("\r\n");
}

/** RFC 5545 §3.3.11 TEXT escaping. */
export function escapeText(value: string) {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r\n|\r|\n/g, "\\n");
}

/** `2029-12-10` → `20291210`. */
export function formatIcsDate(isoDate: string) {
  return isoDate.replace(/-/g, "");
}

/** A UTC instant in basic format, `20291210T090000Z`. */
export function formatIcsInstant(date: Date) {
  const pad = (value: number) => String(value).padStart(2, "0");
  return (
    `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
    `T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`
  );
}

/** Adds one calendar day to an ISO date; used for all-day feed ends. */
export function nextIsoDate(isoDate: string) {
  const [year, month, day] = isoDate.split("-").map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + 1));
  return next.toISOString().slice(0, 10);
}

function wallClockParts(instant: number, timeZone: string) {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  const values: Record<string, string> = {};
  for (const part of formatter.formatToParts(new Date(instant))) {
    if (part.type !== "literal") values[part.type] = part.value;
  }

  return {
    year: Number(values.year),
    month: Number(values.month),
    day: Number(values.day),
    hour: Number(values.hour) % 24,
    minute: Number(values.minute),
    second: Number(values.second),
  };
}

function offsetMs(instant: number, timeZone: string) {
  const parts = wallClockParts(instant, timeZone);
  const asUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  return asUtc - Math.floor(instant / 1000) * 1000;
}

/**
 * Converts a wall-clock time in the institution's time zone to a UTC instant,
 * so a 09:00 class stays 09:00 in Lagos whatever the server thinks the zone is.
 */
export function zonedTimeToUtc(isoDate: string, time: string, timeZone: string) {
  const [year, month, day] = isoDate.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  const guess = Date.UTC(year, month - 1, day, hour, minute, 0);
  const first = guess - offsetMs(guess, timeZone);
  // A second pass settles times that fall on a daylight-saving boundary.
  return new Date(guess - offsetMs(first, timeZone));
}

function eventLines(event: FeedEvent, stamp: string) {
  const lines: string[] = ["BEGIN:VEVENT", `UID:${escapeText(event.uid)}`, `DTSTAMP:${stamp}`];

  if (event.kind === "timed") {
    lines.push(
      `DTSTART:${formatIcsInstant(event.start)}`,
      `DTEND:${formatIcsInstant(event.end)}`,
      `SUMMARY:${escapeText(event.summary)}`,
    );
    if (event.description) lines.push(`DESCRIPTION:${escapeText(event.description)}`);
    if (event.location) lines.push(`LOCATION:${escapeText(event.location)}`);
    lines.push(`STATUS:${event.tentative ? "TENTATIVE" : "CONFIRMED"}`, "TRANSP:OPAQUE");
  } else {
    lines.push(
      `DTSTART;VALUE=DATE:${formatIcsDate(event.startDate)}`,
      `DTEND;VALUE=DATE:${formatIcsDate(nextIsoDate(event.endDate))}`,
      `SUMMARY:${escapeText(event.summary)}`,
    );
    if (event.description) lines.push(`DESCRIPTION:${escapeText(event.description)}`);
    if (event.categories?.length) {
      lines.push(`CATEGORIES:${event.categories.map(escapeText).join(",")}`);
    }
    lines.push("TRANSP:TRANSPARENT");
  }

  lines.push("END:VEVENT");
  return lines;
}

/** The complete `text/calendar` body. Deterministic for a given input. */
export function buildCalendar(input: {
  name: string;
  timeZone: string;
  events: FeedEvent[];
  /** Defaults to now; tests pass a fixed instant. */
  stamp?: Date;
}) {
  const stamp = formatIcsInstant(input.stamp ?? new Date());
  const sorted = [...input.events].sort((a, b) => {
    const left = a.kind === "timed" ? a.start.getTime() : Date.parse(`${a.startDate}T00:00:00Z`);
    const right = b.kind === "timed" ? b.start.getTime() : Date.parse(`${b.startDate}T00:00:00Z`);
    return left - right;
  });

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Acadence//Academic calendar//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeText(input.name)}`,
    `X-WR-TIMEZONE:${escapeText(input.timeZone)}`,
    "REFRESH-INTERVAL;VALUE=DURATION:PT12H",
    "X-PUBLISHED-TTL:PT12H",
  ];

  for (const event of sorted) lines.push(...eventLines(event, stamp));
  lines.push("END:VCALENDAR");

  return `${lines.map(foldLine).join("\r\n")}\r\n`;
}
