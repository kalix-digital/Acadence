"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireCapability } from "@/lib/auth/require";
import { departmentWorkload } from "@/lib/workloads/data";
import { createClient } from "@/lib/supabase/server";

function scopeUrl(
  semesterId: string,
  departmentId: string,
  state: { updated?: string; error?: string },
) {
  const params = new URLSearchParams({ semester: semesterId, department: departmentId });
  if (state.updated) params.set("updated", state.updated);
  if (state.error) params.set("error", state.error);
  return `/institution/workloads?${params.toString()}`;
}

/**
 * Saves one lecturer's non-teaching hours. The database refuses the write once
 * the department's record has been submitted (OQ-055).
 */
export async function saveNonTeachingHoursAction(formData: FormData) {
  const context = await requireCapability("manage_workload");
  const institutionId = context.membership.institutionId;

  const semesterId = String(formData.get("semesterId") ?? "");
  const departmentId = String(formData.get("departmentId") ?? "");
  const lecturerId = String(formData.get("lecturerId") ?? "");
  const raw = String(formData.get("nonTeachingHours") ?? "").trim();

  if (!institutionId || !semesterId || !departmentId || !lecturerId) {
    redirect(scopeUrl(semesterId, departmentId, { error: "Choose a semester and department first." }));
  }

  const hours = Number(raw);
  if (!raw || Number.isNaN(hours) || hours < 0 || hours > 400) {
    redirect(
      scopeUrl(semesterId, departmentId, {
        error: "Non-teaching hours must be a number between 0 and 400.",
      }),
    );
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("save_non_teaching_hours", {
    p_semester: semesterId,
    p_lecturer: lecturerId,
    p_hours: hours,
  });

  if (error) {
    redirect(
      scopeUrl(semesterId, departmentId, {
        error:
          error.code === "42501"
            ? "Your role cannot change workload in that department."
            : error.message,
      }),
    );
  }

  revalidatePath("/institution/workloads");
  redirect(scopeUrl(semesterId, departmentId, { updated: "saved" }));
}

/**
 * Submits the department's figures for approval. Values are recomputed here
 * from the live published version, so a crafted form cannot inflate or shrink
 * a lecturer's contact hours.
 */
export async function submitWorkloadAction(formData: FormData) {
  const context = await requireCapability("manage_workload");
  const institutionId = context.membership.institutionId;

  const semesterId = String(formData.get("semesterId") ?? "");
  const departmentId = String(formData.get("departmentId") ?? "");

  if (!institutionId || !semesterId || !departmentId) {
    redirect(scopeUrl(semesterId, departmentId, { error: "Choose a semester and department first." }));
  }

  const workload = await departmentWorkload(institutionId, semesterId, departmentId);
  if (!workload) {
    redirect(scopeUrl(semesterId, departmentId, { error: "That semester or department no longer exists." }));
  }
  if (workload.rows.length === 0) {
    redirect(
      scopeUrl(semesterId, departmentId, {
        error: "This department has no active lecturers, so there is nothing to submit.",
      }),
    );
  }

  const rows = workload.rows.map((row) => ({
    lecturer_id: row.lecturerId,
    contact_hours: row.contactHours,
    non_teaching_hours: row.nonTeachingHours,
    limit_hours: row.limitHours,
    teaching_weeks: row.teachingWeeks,
  }));

  const supabase = await createClient();
  const { error } = await supabase.rpc("submit_workload", {
    p_semester: semesterId,
    p_department: departmentId,
    p_rows: rows,
  });

  if (error) {
    redirect(
      scopeUrl(semesterId, departmentId, {
        error:
          error.code === "42501"
            ? "Your role cannot submit workload for that department."
            : error.message,
      }),
    );
  }

  revalidatePath("/institution/workloads");
  redirect(scopeUrl(semesterId, departmentId, { updated: "submitted" }));
}

/** Institution Admin approves or sends the department's workload back. */
export async function reviewWorkloadAction(formData: FormData) {
  const context = await requireCapability("manage_workload");
  const institutionId = context.membership.institutionId;

  const semesterId = String(formData.get("semesterId") ?? "");
  const departmentId = String(formData.get("departmentId") ?? "");
  const decision = String(formData.get("decision") ?? "");
  const note = String(formData.get("note") ?? "").trim();

  if (!institutionId || !semesterId || !departmentId) {
    redirect(scopeUrl(semesterId, departmentId, { error: "Choose a semester and department first." }));
  }
  if (decision !== "approve" && decision !== "reject") {
    redirect(scopeUrl(semesterId, departmentId, { error: "Choose approve or send back." }));
  }
  if (decision === "reject" && !note) {
    redirect(scopeUrl(semesterId, departmentId, { error: "Give a reason when you send a workload back." }));
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("review_workload", {
    p_semester: semesterId,
    p_department: departmentId,
    p_approve: decision === "approve",
    p_note: note || null,
  });

  if (error) {
    redirect(
      scopeUrl(semesterId, departmentId, {
        error:
          error.code === "42501"
            ? "Only an Institution Admin can review workload."
            : error.message,
      }),
    );
  }

  revalidatePath("/institution/workloads");
  redirect(
    scopeUrl(semesterId, departmentId, {
      updated: decision === "approve" ? "approved" : "rejected",
    }),
  );
}

/**
 * Sets or clears an override. `scope=faculty` stores a faculty default;
 * `scope=lecturer` stores a personal limit; an empty value removes the
 * override so the next level down applies again.
 */
export async function saveWorkloadLimitAction(formData: FormData) {
  const context = await requireCapability("manage_workload");
  const institutionId = context.membership.institutionId;

  const semesterId = String(formData.get("semesterId") ?? "");
  const departmentId = String(formData.get("departmentId") ?? "");
  const scope = String(formData.get("scope") ?? "");
  const targetId = String(formData.get("targetId") ?? "");
  const raw = String(formData.get("maxHours") ?? "").trim();

  if (!institutionId || !semesterId || !departmentId) {
    redirect(scopeUrl(semesterId, departmentId, { error: "Choose a semester and department first." }));
  }
  if (scope !== "faculty" && scope !== "lecturer") {
    redirect(scopeUrl(semesterId, departmentId, { error: "Choose a faculty or lecturer limit." }));
  }
  if (!targetId) {
    redirect(scopeUrl(semesterId, departmentId, { error: "Choose who the limit belongs to." }));
  }

  let hours: number | null = null;
  if (raw) {
    hours = Number(raw);
    if (Number.isNaN(hours) || hours <= 0 || hours > 60) {
      redirect(
        scopeUrl(semesterId, departmentId, {
          error: "A workload limit must be greater than 0 and at most 60 hours.",
        }),
      );
    }
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("set_workload_limit", {
    p_institution: institutionId,
    p_faculty: scope === "faculty" ? targetId : null,
    p_lecturer: scope === "lecturer" ? targetId : null,
    p_max_hours: hours,
  });

  if (error) {
    redirect(
      scopeUrl(semesterId, departmentId, {
        error:
          error.code === "42501"
            ? "Your role cannot change workload limits at that scope."
            : error.message,
      }),
    );
  }

  revalidatePath("/institution/workloads");
  redirect(scopeUrl(semesterId, departmentId, { updated: "limit-saved" }));
}
