"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireCapability } from "@/lib/auth/require";
import { upsertLectureNotice } from "@/lib/notices/data";
import type { LectureNoticeStatus } from "@/types/database";

const STATUSES: LectureNoticeStatus[] = ["holds", "cancelled"];

export async function postLectureNoticeAction(formData: FormData) {
  await requireCapability("post_lecture_notice");

  const entryId = String(formData.get("entryId") ?? "");
  const occurrenceDate = String(formData.get("occurrenceDate") ?? "");
  const status = String(formData.get("status") ?? "cancelled") as LectureNoticeStatus;
  const message = String(formData.get("message") ?? "").trim();
  const semesterId = String(formData.get("semesterId") ?? "");

  const back = `/lecturer/timetable${semesterId ? `?semester=${semesterId}` : ""}`;

  if (!entryId || !occurrenceDate || !STATUSES.includes(status)) {
    redirect(`${back}${semesterId ? "&" : "?"}error=${encodeURIComponent("Choose a class, a date and a notice type.")}`);
  }

  const { error } = await upsertLectureNotice({
    entryId,
    occurrenceDate,
    status,
    message: message || null,
  });

  revalidatePath("/lecturer/timetable");
  revalidatePath("/student");
  revalidatePath("/student/timetable");

  if (error) {
    redirect(`${back}${semesterId ? "&" : "?"}error=${encodeURIComponent(error.message)}`);
  }

  redirect(`${back}${semesterId ? "&" : "?"}updated=notice`);
}
