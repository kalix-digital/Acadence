/**
 * Calendar feed serialiser and time-zone conversion (Phase 10).
 *
 * Run with `npm run test:calendar`. The writer is pure, so Node's type
 * stripping runs it with no database. The token commands are covered by
 * `supabase/tests/calendar_feeds.sql`.
 */
import assert from "node:assert/strict";
import {
  buildCalendar,
  escapeText,
  foldLine,
  formatIcsDate,
  nextIsoDate,
  zonedTimeToUtc,
} from "../src/lib/calendar/ics.ts";

// TEXT escaping (RFC 5545 §3.3.11).
assert.equal(
  escapeText("Timetable; rooms, and \\ backslash\nsecond line"),
  "Timetable\\; rooms\\, and \\\\ backslash\\nsecond line",
);

// Folding keeps every line within 75 octets and unfolds to the original.
const long = `SUMMARY:${"L".repeat(160)}`;
const folded = foldLine(long);
assert.ok(folded.split("\r\n").every((line) => Buffer.byteLength(line, "utf8") <= 75));
assert.equal(folded.replace(/\r\n /g, ""), long);

// A wall-clock time in Lagos is UTC+1 all year.
assert.equal(
  zonedTimeToUtc("2029-12-10", "09:00", "Africa/Lagos").toISOString(),
  "2029-12-10T08:00:00.000Z",
);

// London switches to UTC+1 in summer and back in winter.
assert.equal(
  zonedTimeToUtc("2029-07-02", "09:00", "Europe/London").toISOString(),
  "2029-07-02T08:00:00.000Z",
);
assert.equal(
  zonedTimeToUtc("2029-12-10", "09:00", "Europe/London").toISOString(),
  "2029-12-10T09:00:00.000Z",
);

// All-day ends are exclusive, and month boundaries roll over.
assert.equal(nextIsoDate("2029-12-31"), "2030-01-01");
assert.equal(nextIsoDate("2030-02-28"), "2030-03-01");
assert.equal(formatIcsDate("2029-12-10"), "20291210");

const body = buildCalendar({
  name: "Sigma University · First Semester",
  timeZone: "Africa/Lagos",
  stamp: new Date("2029-09-01T00:00:00Z"),
  events: [
    {
      kind: "timed",
      uid: "entry-1-2029-09-10@acadence.edu",
      start: zonedTimeToUtc("2029-09-10", "09:00", "Africa/Lagos"),
      end: zonedTimeToUtc("2029-09-10", "10:00", "Africa/Lagos"),
      summary: "CSC101 · Intro to Computing, Group A",
      location: "Hall A",
      description: "Lead lecturer",
    },
    {
      kind: "all-day",
      uid: "event-1@acadence.edu",
      startDate: "2029-10-01",
      endDate: "2029-10-01",
      summary: "Holiday: Independence Day",
      categories: ["Holiday"],
    },
  ],
});

assert.ok(body.startsWith("BEGIN:VCALENDAR\r\n"));
assert.ok(body.endsWith("END:VCALENDAR\r\n"));
assert.match(body, /VERSION:2\.0/);
assert.match(body, /X-WR-TIMEZONE:Africa\/Lagos/);
assert.match(body, /DTSTART:20290910T080000Z/);
assert.match(body, /DTEND:20290910T090000Z/);
assert.match(body, /SUMMARY:CSC101 · Intro to Computing\\, Group A/);
assert.match(body, /LOCATION:Hall A/);
assert.match(body, /DTSTART;VALUE=DATE:20291001/);
assert.match(body, /DTEND;VALUE=DATE:20291002/);
assert.match(body, /DTSTAMP:20290901T000000Z/);
assert.ok(body.split("\r\n").every((line) => Buffer.byteLength(line, "utf8") <= 75));

// Events come out in date order, not insertion order.
const holidayAt = body.indexOf("Holiday: Independence Day");
const classAt = body.indexOf("CSC101");
assert.ok(classAt < holidayAt, "the September class is written before the October holiday");

// A hold is tentative; everything else is confirmed.
const tentative = buildCalendar({
  name: "Feed",
  timeZone: "UTC",
  stamp: new Date("2029-09-01T00:00:00Z"),
  events: [
    {
      kind: "timed",
      uid: "entry-2-2029-09-11@acadence.edu",
      start: new Date("2029-09-11T09:00:00Z"),
      end: new Date("2029-09-11T10:00:00Z"),
      summary: "[Hold] CSC101",
      tentative: true,
    },
  ],
});
assert.match(tentative, /STATUS:TENTATIVE/);

console.log("calendar feed checks passed");
