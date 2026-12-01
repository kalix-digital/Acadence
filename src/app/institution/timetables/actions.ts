"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireTimetableAccess, requireTimetableReader } from "@/lib/timetables/access";
import { getDraft, offeringsForSemester, timetableLookups } from "@/lib/timetables/data";
import {
  buildTimetableImport,
  IDLE_TIMETABLE_IMPORT,
  type TimetableImportState,
} from "@/lib/timetables/import";
import { loadChangeRequestConflicts, loadDraftConflicts } from "@/lib/timetables/report";
import {
  parseChangeRequest,
  parseLecturerAvailability,
  parseTimetableDraft,
  parseTimetableEntry,
} from "@/lib/timetables/validation";
import type { FormState } from "@/lib/forms";
import { createClient } from "@/lib/supabase/server";

type DbError = { code?: string; message: string };

function invalid(errors: Record<string, string>): FormState {
  return {
    status: "error",
    message: "Check the highlighted fields and try again.",
    fieldErrors: errors,
  };
}

function dbError(scope: string, error: DbError): FormState {
  console.error(`[timetables] ${scope}`, error.message);

  if (error.code === "23P01") {
    return {
      status: "error",
      message:
        "That room, lecturer or student group is already booked at that time. Adjust the slot or the assignment.",
      fieldErrors: { startsAt: "This slot overlaps another entry." },
    };
  }

  if (error.code === "P0001") {
    return { status: "error", message: error.message };
  }

  if (error.code === "23505") {
    return {
      status: "error",
      message: "A draft with that title already exists for this semester.",
      fieldErrors: { title: "Choose a different title." },
    };
  }

  if (error.code === "42501") {
    return {
      status: "error",
      message: "Your role cannot change this timetable at that scope. Ask an administrator.",
    };
  }

  if (error.code === "23503") {
    return {
      status: "error",
      message: "One of those references belongs to a different part of the institution.",
    };
  }

  if (error.code === "23514") {
    return { status: "error", message: "One of those values breaks a timetable rule." };
  }

  return { status: "error", message: "The timetable could not be saved. Try again." };
}

// ---------------------------------------------------------------------------
// Drafts
// ---------------------------------------------------------------------------
export async function saveTimetableDraftAction(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const context = await requireTimetableAccess();
  const institutionId = context.membership.institutionId;
  if (!institutionId) return { status: "error", message: "No active institution selected." };

  const parsed = parseTimetableDraft(formData);
  if (!parsed.ok) return invalid(parsed.errors);

  const supabase = await createClient();
  const values = {
    semester_id: parsed.data.semesterId,
    department_id: parsed.data.departmentId,
    faculty_id: parsed.data.facultyId,
    title: parsed.data.title,
  };

  if (parsed.data.id) {
    const { error } = await supabase
      .from("timetable_drafts")
      .update(values)
      .eq("id", parsed.data.id)
      .eq("institution_id", institutionId);
    if (error) return dbError("draft update", error);

    revalidatePath("/institution/timetables");
    revalidatePath(`/institution/timetables/drafts/${parsed.data.id}`);
    return { status: "success", message: "Draft saved." };
  }

  const { data, error } = await supabase
    .from("timetable_drafts")
    .insert({ ...values, institution_id: institutionId, created_by: context.user.id })
    .select("id")
    .single();

  if (error) return dbError("draft create", error);

  revalidatePath("/institution/timetables");
  redirect(`/institution/timetables/drafts/${data.id}?updated=created`);
}

export async function archiveTimetableDraftAction(formData: FormData) {
  const context = await requireTimetableAccess();
  const institutionId = context.membership.institutionId;
  const id = String(formData.get("id") ?? "");
  const archived = String(formData.get("archived") ?? "1") !== "0";

  if (!institutionId || !id) redirect("/institution/timetables?error=invalid");

  const supabase = await createClient();
  const { error } = await supabase
    .from("timetable_drafts")
    .update({ archived_at: archived ? new Date().toISOString() : null })
    .eq("id", id)
    .eq("institution_id", institutionId);

  if (error) {
    redirect(
      `/institution/timetables?error=${encodeURIComponent(
        error.code === "42501" ? "Your role cannot archive that draft." : "That draft could not be updated.",
      )}`,
    );
  }

  revalidatePath("/institution/timetables");
  revalidatePath(`/institution/timetables/drafts/${id}`);
  redirect(`/institution/timetables?updated=${archived ? "archived" : "restored"}`);
}

// ---------------------------------------------------------------------------
// Entries
// ---------------------------------------------------------------------------
export async function saveTimetableEntryAction(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const context = await requireTimetableAccess();
  const institutionId = context.membership.institutionId;
  if (!institutionId) return { status: "error", message: "No active institution selected." };

  const parsed = parseTimetableEntry(formData);
  if (!parsed.ok) return invalid(parsed.errors);

  const supabase = await createClient();
  const values = {
    draft_id: parsed.data.draftId,
    department_id: parsed.data.departmentId,
    offering_id: parsed.data.offeringId,
    lecturer_id: parsed.data.lecturerId,
    room_id: parsed.data.roomId,
    group_id: parsed.data.groupId,
    day_of_week: parsed.data.dayOfWeek,
    starts_at: parsed.data.startsAt,
    ends_at: parsed.data.endsAt,
    is_fixed: parsed.data.isFixed,
    notes: parsed.data.notes,
  };

  const { error } = parsed.data.id
    ? await supabase
        .from("timetable_entries")
        .update(values)
        .eq("id", parsed.data.id)
        .eq("institution_id", institutionId)
    : await supabase.from("timetable_entries").insert({
        ...values,
        institution_id: institutionId,
      });

  if (error) return dbError("entry save", error);

  revalidatePath(`/institution/timetables/drafts/${parsed.data.draftId}`);
  return {
    status: "success",
    message: parsed.data.id ? "Entry updated." : "Entry added to the draft.",
  };
}

export async function deleteTimetableEntryAction(formData: FormData) {
  const context = await requireTimetableAccess();
  const institutionId = context.membership.institutionId;
  const id = String(formData.get("id") ?? "");
  const draftId = String(formData.get("draftId") ?? "");

  if (!institutionId || !id || !draftId) redirect("/institution/timetables?error=invalid");

  const supabase = await createClient();
  const { error } = await supabase
    .from("timetable_entries")
    .delete()
    .eq("id", id)
    .eq("institution_id", institutionId)
    .eq("draft_id", draftId);

  if (error) {
    redirect(
      `/institution/timetables/drafts/${draftId}?error=${encodeURIComponent(
        error.code === "P0001" ? error.message : "That entry could not be removed.",
      )}`,
    );
  }

  revalidatePath(`/institution/timetables/drafts/${draftId}`);
  redirect(`/institution/timetables/drafts/${draftId}?updated=removed`);
}

export type MoveEntryResult = { ok: boolean; message?: string };

/**
 * Drag-and-drop moves. The form-based editor is the accessible path to the
 * same change; this only skips the round trip through a full form.
 */
export async function moveTimetableEntryAction(input: {
  entryId: string;
  dayOfWeek: number;
  startsAt: string;
  endsAt: string;
}): Promise<MoveEntryResult> {
  const context = await requireTimetableAccess();
  const institutionId = context.membership.institutionId;
  if (!institutionId) return { ok: false, message: "No active institution selected." };

  if (
    !/^[0-9a-f-]{36}$/i.test(input.entryId) ||
    !Number.isInteger(input.dayOfWeek) ||
    input.dayOfWeek < 1 ||
    input.dayOfWeek > 7 ||
    !/^\d{2}:\d{2}$/.test(input.startsAt) ||
    !/^\d{2}:\d{2}$/.test(input.endsAt) ||
    input.endsAt <= input.startsAt
  ) {
    return { ok: false, message: "That drop is not a valid slot." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("timetable_entries")
    .update({
      day_of_week: input.dayOfWeek,
      starts_at: input.startsAt,
      ends_at: input.endsAt,
    })
    .eq("id", input.entryId)
    .eq("institution_id", institutionId)
    .not("draft_id", "is", null);

  if (error) {
    return {
      ok: false,
      message:
        error.code === "23P01"
          ? "That slot overlaps another entry for the same room, lecturer or group."
          : error.code === "P0001"
            ? error.message
            : "The entry could not be moved.",
    };
  }

  revalidatePath("/institution/timetables");
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Publishing
// ---------------------------------------------------------------------------
export async function publishTimetableAction(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const context = await requireTimetableAccess();
  const institutionId = context.membership.institutionId;
  if (!institutionId) return { status: "error", message: "No active institution selected." };

  const draftId = String(formData.get("draftId") ?? "");
  const summary = String(formData.get("summary") ?? "").trim();
  const acknowledged = String(formData.get("acknowledge") ?? "") === "1";
  if (!draftId) return { status: "error", message: "Choose a draft to publish." };

  // Recompute on the server from the database; a stale browser result is
  // never trusted (FR-CONF-007). The transaction that follows is serialised
  // per semester by the publish function (FR-CONF-008).
  const candidate = await loadDraftConflicts(institutionId, draftId);
  if (!candidate) {
    return { status: "error", message: "That draft or its semester no longer exists." };
  }

  const { report } = candidate;

  if (report.blocking) {
    const shown = report.conflicts
      .filter((conflict) => conflict.hard)
      .slice(0, 5)
      .map((conflict) => `• ${conflict.title}: ${conflict.explanation}`);
    const extra = report.hardCount > 5 ? `\n…and ${report.hardCount - 5} more.` : "";
    return {
      status: "error",
      message: `Publishing is blocked by ${report.hardCount} hard ${
        report.hardCount === 1 ? "conflict" : "conflicts"
      }:\n${shown.join("\n")}${extra}`,
    };
  }

  if (report.warningCount > 0 && !acknowledged) {
    return {
      status: "error",
      message: `This draft has ${report.warningCount} warning${
        report.warningCount === 1 ? "" : "s"
      }. Review the conflict report and tick “Publish with warnings” to continue.`,
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("publish_timetable_draft", {
    p_draft_id: candidate.draft.id,
    p_change_summary: summary || `Published ${candidate.draft.title}`,
    p_report: report,
  });

  if (error) return dbError("publish", error);

  revalidatePath("/institution/timetables");
  revalidatePath("/institution/timetables/versions");
  revalidatePath("/institution/timetables/views");
  revalidatePath(`/institution/timetables/drafts/${draftId}`);
  revalidatePath("/institution/facilities/utilisation");
  return {
    status: "success",
    message:
      report.warningCount > 0
        ? `Published with ${report.warningCount} recorded warning${
            report.warningCount === 1 ? "" : "s"
          }. The previous version is superseded and remains in history.`
        : "Published. The previous version is superseded and remains in history.",
  };
}

export async function duplicateTimetableDraftAction(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const context = await requireTimetableAccess();
  const institutionId = context.membership.institutionId;
  if (!institutionId) return { status: "error", message: "No active institution selected." };

  const draftId = String(formData.get("draftId") ?? "");
  const semesterId = String(formData.get("semesterId") ?? "");
  const title = String(formData.get("title") ?? "").trim();

  if (!draftId || !semesterId) {
    return { status: "error", message: "Choose the target semester." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("duplicate_timetable_draft", {
    p_draft_id: draftId,
    p_semester_id: semesterId,
    p_title: title,
  });

  if (error) return dbError("duplicate", error);

  const result = data as { draft_id: string; copied: number; skipped: unknown[] } | null;
  if (!result) return { status: "error", message: "The draft could not be copied." };

  revalidatePath("/institution/timetables");
  redirect(
    `/institution/timetables/drafts/${result.draft_id}?updated=copied&copied=${result.copied}&skipped=${
      result.skipped?.length ?? 0
    }`,
  );
}

export async function archiveTimetableVersionAction(formData: FormData) {
  const context = await requireTimetableAccess();
  const institutionId = context.membership.institutionId;
  const id = String(formData.get("id") ?? "");

  if (!institutionId || !id) redirect("/institution/timetables/versions?error=invalid");

  const supabase = await createClient();
  const { error } = await supabase.rpc("archive_timetable_version", { p_version_id: id });

  if (error) {
    redirect(
      `/institution/timetables/versions?error=${encodeURIComponent(
        error.code === "P0001" || error.code === "42501"
          ? error.message
          : "That version could not be archived.",
      )}`,
    );
  }

  revalidatePath("/institution/timetables/versions");
  redirect("/institution/timetables/versions?updated=archived");
}

// ---------------------------------------------------------------------------
// Lecturer availability
// ---------------------------------------------------------------------------
export async function saveLecturerAvailabilityAction(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const context = await requireTimetableAccess();
  const institutionId = context.membership.institutionId;
  if (!institutionId) return { status: "error", message: "No active institution selected." };

  const parsed = parseLecturerAvailability(formData);
  if (!parsed.ok) return invalid(parsed.errors);

  const supabase = await createClient();
  const values = {
    lecturer_id: parsed.data.lecturerId,
    semester_id: parsed.data.semesterId,
    day_of_week: parsed.data.dayOfWeek,
    opens_at: parsed.data.opensAt,
    closes_at: parsed.data.closesAt,
  };

  const { error } = parsed.data.id
    ? await supabase
        .from("lecturer_availability")
        .update(values)
        .eq("id", parsed.data.id)
        .eq("institution_id", institutionId)
    : await supabase
        .from("lecturer_availability")
        .insert({ ...values, institution_id: institutionId });

  if (error) {
    if (error.code === "23P01" || error.code === "P0001") {
      return {
        status: "error",
        message: "This lecturer already has an availability window that overlaps that time.",
        fieldErrors: { opensAt: "Choose a time outside the existing window." },
      };
    }
    return dbError("lecturer availability", error);
  }

  revalidatePath("/institution/timetables/availability");
  return {
    status: "success",
    message: parsed.data.id ? "Availability window updated." : "Availability window added.",
  };
}

export async function archiveLecturerAvailabilityAction(formData: FormData) {
  const context = await requireTimetableAccess();
  const institutionId = context.membership.institutionId;
  const id = String(formData.get("id") ?? "");
  const archived = String(formData.get("archived") ?? "1") !== "0";

  if (!institutionId || !id) redirect("/institution/timetables/availability?error=invalid");

  const supabase = await createClient();
  const { error } = await supabase
    .from("lecturer_availability")
    .update({ archived_at: archived ? new Date().toISOString() : null })
    .eq("id", id)
    .eq("institution_id", institutionId);

  if (error) {
    redirect(
      `/institution/timetables/availability?error=${encodeURIComponent(
        error.code === "42501"
          ? "Your role cannot change this lecturer's availability."
          : "That window could not be updated.",
      )}`,
    );
  }

  revalidatePath("/institution/timetables/availability");
  redirect(`/institution/timetables/availability?updated=${archived ? "archived" : "restored"}`);
}

// ---------------------------------------------------------------------------
// Import
// ---------------------------------------------------------------------------
export async function importTimetableEntriesAction(
  previous: TimetableImportState,
  formData: FormData,
): Promise<TimetableImportState> {
  const context = await requireTimetableAccess();
  const institutionId = context.membership.institutionId;
  if (!institutionId) return { ...IDLE_TIMETABLE_IMPORT, status: "error", message: "No active institution." };

  const draftId = String(formData.get("draftId") ?? "");
  const mode = String(formData.get("mode") ?? "check");
  const csv = String(formData.get("csv") ?? previous.csv ?? "");

  if (!draftId) return { status: "error", message: "Open a draft before importing." };
  if (!csv.trim()) return { status: "error", message: "Paste or upload a CSV first.", draftId };

  const draft = await getDraft(institutionId, draftId);
  if (!draft) return { status: "error", message: "That draft no longer exists.", draftId };

  const [offerings, lookups] = await Promise.all([
    offeringsForSemester(institutionId, draft.semester_id),
    timetableLookups(institutionId),
  ]);

  const { preview, payloads } = buildTimetableImport({
    csv,
    semesterId: draft.semester_id,
    offerings,
    lookups,
  });

  if (mode === "check") {
    return {
      status: preview.fatal || preview.invalid > 0 ? "error" : "checked",
      message: preview.fatal
        ? preview.fatal
        : preview.invalid > 0
          ? `${preview.invalid} of ${preview.total} rows need attention. Nothing has been imported.`
          : `${preview.valid} rows validated. Import to write them to this draft.`,
      draftId,
      csv,
      preview,
    };
  }

  if (preview.fatal || preview.invalid > 0 || payloads.length === 0) {
    return {
      status: "error",
      message: "Fix every row before importing; nothing was written.",
      draftId,
      csv,
      preview,
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("timetable_entries").insert(
    payloads.map((payload) => ({
      ...payload,
      institution_id: institutionId,
      draft_id: draftId,
    })),
  );

  if (error) {
    return {
      status: "error",
      message:
        error.code === "23P01"
          ? "The file clashes with itself or with the draft. Nothing was imported."
          : error.code === "P0001"
            ? error.message
            : "The import failed and nothing was written.",
      draftId,
      csv,
      preview,
    };
  }

  revalidatePath(`/institution/timetables/drafts/${draftId}`);
  return {
    status: "imported",
    message: `${payloads.length} entries imported into the draft.`,
    draftId,
    preview,
    imported: payloads.length,
  };
}

// ---------------------------------------------------------------------------
// Change requests
// ---------------------------------------------------------------------------
export async function submitChangeRequestAction(formData: FormData) {
  const context = await requireTimetableReader();
  const institutionId = context.membership.institutionId;
  const parsed = parseChangeRequest(formData);

  if (!institutionId) redirect("/lecturer/timetable?error=invalid");
  if (!parsed.ok) {
    redirect(`/lecturer/timetable?error=${encodeURIComponent(Object.values(parsed.errors)[0] ?? "Check the form.")}`);
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("submit_timetable_change_request", {
    p_entry_id: parsed.data.entryId,
    p_proposed: {
      day_of_week: parsed.data.dayOfWeek,
      starts_at: parsed.data.startsAt,
      ends_at: parsed.data.endsAt,
      ...(parsed.data.roomId ? { room_id: parsed.data.roomId } : {}),
    },
    p_reason: parsed.data.reason,
  });

  if (error) {
    redirect(
      `/lecturer/timetable?error=${encodeURIComponent(
        error.code === "P0001" || error.code === "42501"
          ? error.message
          : "The change request could not be submitted.",
      )}`,
    );
  }

  revalidatePath("/lecturer/timetable");
  revalidatePath("/institution/timetables/requests");
  redirect("/lecturer/timetable?updated=requested");
}

function reviewError(message: string): never {
  redirect(`/institution/timetables/requests?error=${encodeURIComponent(message)}`);
}

function flashCount(noun: string, count: number) {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

/**
 * Approval publishes a new live version, so it runs the same conflict
 * validation as `publishTimetableAction` before it writes anything: the report
 * is recomputed on the server from the live version with the proposal applied,
 * hard conflicts refuse the approval, warnings need an explicit acknowledgement
 * and the stored report becomes the version's snapshot (FR-CONF-007/010).
 */
export async function reviewChangeRequestAction(formData: FormData) {
  const context = await requireTimetableAccess();
  const institutionId = context.membership.institutionId;
  if (!institutionId) redirect("/institution/timetables/requests?error=invalid");

  const requestId = String(formData.get("id") ?? "");
  const approve = String(formData.get("approve") ?? "") === "1";
  const acknowledged = String(formData.get("acknowledge") ?? "") === "1";
  const note = String(formData.get("note") ?? "").trim();

  if (!requestId) redirect("/institution/timetables/requests?error=invalid");

  const supabase = await createClient();

  if (!approve) {
    const { error } = await supabase.rpc("review_timetable_change_request", {
      p_request_id: requestId,
      p_approve: false,
      p_note: note || null,
    });

    if (error) {
      reviewError(
        error.code === "P0001" || error.code === "42501"
          ? error.message
          : "That change request could not be reviewed.",
      );
    }

    revalidatePath("/institution/timetables/requests");
    revalidatePath("/lecturer/timetable");
    redirect("/institution/timetables/requests?updated=rejected");
  }

  const candidate = await loadChangeRequestConflicts(institutionId, requestId);
  if (!candidate) {
    reviewError(
      "That change request can no longer be applied: it was already reviewed, or the entry has left the live timetable.",
    );
  }

  const { report } = candidate;

  if (report.blocking) {
    const shown = report.conflicts
      .filter((conflict) => conflict.hard)
      .slice(0, 5)
      .map((conflict) => `${conflict.title}: ${conflict.explanation}`);
    const extra = report.hardCount > 5 ? ` and ${flashCount("more", report.hardCount - 5)}` : "";
    reviewError(
      `Approving is blocked by ${flashCount("hard conflict", report.hardCount)}. ${shown.join(
        " ",
      )}${extra}. Reject the request and ask for a different slot.`,
    );
  }

  if (report.warningCount > 0 && !acknowledged) {
    reviewError(
      `This approval would publish ${flashCount("warning", report.warningCount)}. Review the conflict report and tick “Publish with warnings” to continue.`,
    );
  }

  const { error } = await supabase.rpc("review_timetable_change_request", {
    p_request_id: requestId,
    p_approve: true,
    p_note: note || null,
    p_report: report,
    p_expected_version: candidate.versionId,
  });

  if (error) {
    reviewError(
      error.code === "P0001" || error.code === "42501"
        ? error.message
        : "That change request could not be approved.",
    );
  }

  revalidatePath("/institution/timetables/requests");
  revalidatePath("/institution/timetables/versions");
  revalidatePath("/institution/timetables/views");
  revalidatePath("/lecturer/timetable");
  redirect(
    `/institution/timetables/requests?updated=${
      report.warningCount > 0 ? "approved-warnings" : "approved"
    }`,
  );
}
