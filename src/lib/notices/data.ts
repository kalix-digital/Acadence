import { createClient } from "@/lib/supabase/server";
import type { LectureNoticeRow, LectureNoticeStatus } from "@/types/database";

export type LectureNoticeDetail = LectureNoticeRow & {
  offeringLabel: string;
  dayOfWeek: number;
  startsAt: string;
  endsAt: string;
  lecturerName: string;
  roomName: string;
};

const SELECT = "id, institution_id, entry_id, occurrence_date, status, message, created_by, created_at, updated_at";

/**
 * Notices for a set of entries, decorated with the class details a dashboard
 * needs. Only rows the caller may read come back through RLS.
 */
export async function noticesForEntries(
  institutionId: string,
  entryIds: string[],
): Promise<LectureNoticeDetail[]> {
  if (entryIds.length === 0) return [];

  const supabase = await createClient();
  const [notices, entries] = await Promise.all([
    supabase
      .from("lecture_notices")
      .select(SELECT)
      .eq("institution_id", institutionId)
      .in("entry_id", entryIds)
      .order("occurrence_date", { ascending: true })
      .limit(200),
    supabase
      .from("timetable_entries")
      .select("id, day_of_week, starts_at, ends_at, lecturer_id, room_id, offering_id")
      .eq("institution_id", institutionId)
      .in("id", entryIds),
  ]);

  if (notices.error) {
    console.error("[notices] could not load notices", notices.error.message);
    return [];
  }
  if (entries.error) {
    console.error("[notices] could not load entries", entries.error.message);
    return [];
  }

  const entryRows = (entries.data ?? []) as {
    id: string;
    day_of_week: number;
    starts_at: string;
    ends_at: string;
    lecturer_id: string | null;
    room_id: string | null;
    offering_id: string | null;
  }[];

  const lecturerIds = [...new Set(entryRows.map((row) => row.lecturer_id).filter(Boolean) as string[])];
  const roomIds = [...new Set(entryRows.map((row) => row.room_id).filter(Boolean) as string[])];
  const offeringIds = [
    ...new Set(entryRows.map((row) => row.offering_id).filter(Boolean) as string[]),
  ];

  const [lecturers, rooms, offerings] = await Promise.all([
    lecturerIds.length > 0
      ? supabase.from("lecturers").select("id, title, first_name, last_name").in("id", lecturerIds)
      : Promise.resolve({ data: [], error: null }),
    roomIds.length > 0
      ? supabase.from("rooms").select("id, name").in("id", roomIds)
      : Promise.resolve({ data: [], error: null }),
    offeringIds.length > 0
      ? supabase.from("course_offerings").select("id, course_id").in("id", offeringIds)
      : Promise.resolve({ data: [], error: null }),
  ]);

  const courseIds = [
    ...new Set(
      ((offerings.data ?? []) as { id: string; course_id: string }[]).map((row) => row.course_id),
    ),
  ];
  const courses =
    courseIds.length > 0
      ? await supabase.from("courses").select("id, code, title").in("id", courseIds)
      : { data: [], error: null };

  const lecturerNames = new Map(
    (
      (lecturers.data ?? []) as {
        id: string;
        title: string | null;
        first_name: string;
        last_name: string;
      }[]
    ).map((row) => [
      row.id,
      [row.title, `${row.first_name} ${row.last_name}`.trim()].filter(Boolean).join(" "),
    ]),
  );
  const roomNames = new Map(
    ((rooms.data ?? []) as { id: string; name: string }[]).map((row) => [row.id, row.name]),
  );
  const courseById = new Map(
    ((courses.data ?? []) as { id: string; code: string; title: string }[]).map((row) => [
      row.id,
      row,
    ]),
  );
  const offeringLabels = new Map(
    ((offerings.data ?? []) as { id: string; course_id: string }[]).map((row) => {
      const course = courseById.get(row.course_id);
      return [row.id, course ? `${course.code} · ${course.title}` : "Class"];
    }),
  );
  const entryMap = new Map(entryRows.map((row) => [row.id, row]));

  return ((notices.data ?? []) as LectureNoticeRow[]).map((notice) => {
    const entry = entryMap.get(notice.entry_id);
    return {
      ...notice,
      offeringLabel: entry?.offering_id
        ? offeringLabels.get(entry.offering_id) ?? "Class"
        : "Class",
      dayOfWeek: entry?.day_of_week ?? 1,
      startsAt: entry?.starts_at ?? "00:00:00",
      endsAt: entry?.ends_at ?? "00:00:00",
      lecturerName: entry?.lecturer_id ? lecturerNames.get(entry.lecturer_id) ?? "—" : "—",
      roomName: entry?.room_id ? roomNames.get(entry.room_id) ?? "—" : "—",
    };
  });
}

/** Upcoming notices (today onward, plus the last week) for a student's classes. */
export async function studentNotices(institutionId: string, userId: string) {
  const supabase = await createClient();
  const student = await supabase
    .from("students")
    .select("id")
    .eq("institution_id", institutionId)
    .eq("user_id", userId)
    .limit(1)
    .maybeSingle();

  if (student.error) {
    console.error("[notices] could not load student", student.error.message);
    return [];
  }
  if (!student.data?.id) return [];

  const memberships = await supabase
    .from("student_group_members")
    .select("group_id")
    .eq("institution_id", institutionId)
    .eq("student_id", student.data.id)
    .is("archived_at", null);

  const groupIds = ((memberships.data ?? []) as { group_id: string }[]).map((row) => row.group_id);
  if (groupIds.length === 0) return [];

  const entries = await supabase
    .from("timetable_entries")
    .select("id")
    .eq("institution_id", institutionId)
    .in("group_id", groupIds);

  return noticesForEntries(
    institutionId,
    ((entries.data ?? []) as { id: string }[]).map((row) => row.id),
  );
}

export async function upsertLectureNotice(input: {
  entryId: string;
  occurrenceDate: string;
  status: LectureNoticeStatus;
  message: string | null;
}) {
  const supabase = await createClient();
  return supabase.rpc("post_lecture_notice", {
    p_entry: input.entryId,
    p_date: input.occurrenceDate,
    p_status: input.status,
    p_message: input.message,
  });
}
