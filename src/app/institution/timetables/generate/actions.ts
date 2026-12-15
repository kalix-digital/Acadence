"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireTimetableAccess } from "@/lib/timetables/access";
import { createClient } from "@/lib/supabase/server";
import { loadGenerationInput, loadSchedulingRun, type SchedulingRunRow } from "@/lib/scheduling/data";
import {
  buildSchedulingResult,
  emptySchedulingState,
  ENGINE_VERSION,
  scheduleChunk,
  schedulingProgress,
  seedFrom,
  type SchedulingInput,
  type SchedulingState,
} from "@/lib/scheduling/engine";

/** Offerings scheduled per resumable step; a step should finish in seconds. */
const CHUNK_OFFERINGS = 20;

/**
 * Draft names must be unique per institution and semester while unarchived
 * (`timetable_drafts_title_unique`), so every generated draft carries the run
 * id. The fixed default made the second run fail on that constraint.
 */
function generatedDraftTitle(runId: string) {
  return `Generated timetable · run ${runId.slice(0, 8)}`;
}

export type GenerationStep = {
  status: "running" | "completed" | "failed" | "cancelled";
  progress: number;
  draftId?: string | null;
  placed?: number;
  unplaced?: number;
  score?: number | null;
  message?: string;
};

function generationUrl(message: string) {
  return `/institution/timetables/generate?error=${encodeURIComponent(message)}`;
}

function stepFromRun(run: SchedulingRunRow): GenerationStep {
  if (run.status === "completed") {
    const result = (run.result ?? {}) as { score?: { total?: number }; stats?: { placedOfferings?: number } };
    return {
      status: "completed",
      progress: 100,
      draftId: run.draft_id,
      placed: result.stats?.placedOfferings,
      unplaced: Array.isArray(run.unplaced) ? run.unplaced.length : 0,
      score: result.score?.total ?? null,
    };
  }

  if (run.status === "cancelled") {
    return { status: "cancelled", progress: run.progress, message: "Generation was cancelled." };
  }

  if (run.status === "failed") {
    return {
      status: "failed",
      progress: run.progress,
      message: run.error ?? "Generation failed.",
    };
  }

  return { status: "running", progress: run.progress, draftId: run.draft_id };
}

/**
 * Starts a run: the engine's complete input is loaded, then persisted with a
 * seed and the engine version before any work happens (FR-GEN-004). The run
 * continues on its own page in resumable chunks.
 */
export async function startGenerationAction(formData: FormData) {
  const context = await requireTimetableAccess();
  const institutionId = context.membership.institutionId;
  if (!institutionId) redirect(generationUrl("No active institution selected."));

  const semesterId = String(formData.get("semesterId") ?? "");
  const departmentId = String(formData.get("departmentId") ?? "none");
  const facultyId = String(formData.get("facultyId") ?? "none");

  if (!semesterId) redirect(generationUrl("Choose a semester to generate."));
  if (departmentId !== "none" && facultyId !== "none") {
    redirect(generationUrl("Generate either one department or one faculty, not both."));
  }

  const scope = {
    departmentId: departmentId === "none" ? null : departmentId,
    facultyId: facultyId === "none" ? null : facultyId,
  };
  const seed = seedFrom(`${institutionId}:${semesterId}:${crypto.randomUUID()}`);

  const bundle = await loadGenerationInput(institutionId, semesterId, scope, seed);
  if (!bundle) redirect(generationUrl("That semester no longer exists in this institution."));
  if (bundle.input.offerings.length === 0) {
    redirect(
      generationUrl(
        "No active course offerings in that scope. Add offerings, lecturers and room availability first.",
      ),
    );
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_scheduling_run", {
    p_semester: semesterId,
    p_department: scope.departmentId,
    p_faculty: scope.facultyId,
    p_seed: seed,
    p_engine_version: ENGINE_VERSION,
    p_input: bundle.input as unknown as Record<string, unknown>,
  });

  if (error) {
    redirect(
      generationUrl(
        error.code === "42501"
          ? "Your role cannot generate a timetable at that scope."
          : error.message || "The generation run could not be started.",
      ),
    );
  }

  revalidatePath("/institution/timetables/generate");
  redirect(`/institution/timetables/generate/${data as string}`);
}

/**
 * Advances one chunk. The browser calls this repeatedly, so a semester with
 * hundreds of entries reports progress and stays cancellable without a
 * background worker (FR-GEN-005). Reopening the page resumes from the stored
 * checkpoint.
 */
export async function advanceGenerationAction(runId: string): Promise<GenerationStep> {
  const context = await requireTimetableAccess();
  const institutionId = context.membership.institutionId;
  if (!institutionId) return { status: "failed", progress: 0, message: "No active institution." };

  const run = await loadSchedulingRun(institutionId, runId);
  if (!run) return { status: "failed", progress: 0, message: "That run no longer exists." };
  if (run.status !== "running") return stepFromRun(run);

  if (run.cancel_requested) {
    return { status: "cancelled", progress: run.progress, message: "Generation was cancelled." };
  }

  const input = run.input as unknown as SchedulingInput;
  if (!Array.isArray(input.offerings) || !input.settings) {
    await createClient().then((supabase) =>
      supabase.rpc("fail_scheduling_run", { p_run_id: runId, p_error: "The run input snapshot is unreadable." }),
    );
    return { status: "failed", progress: run.progress, message: "The run input snapshot is unreadable." };
  }

  const fallback = emptySchedulingState(input);
  const stored = run.state as Partial<SchedulingState>;
  const state: SchedulingState = {
    entries: Array.isArray(stored.entries) ? stored.entries : fallback.entries,
    unplaced: Array.isArray(stored.unplaced) ? stored.unplaced : [],
    cursor: typeof stored.cursor === "number" ? stored.cursor : 0,
    title: typeof stored.title === "string" ? stored.title : undefined,
  };

  const next = scheduleChunk(input, state, CHUNK_OFFERINGS);

  if (next.cursor < input.offerings.length) {
    const progress = schedulingProgress(input, next);
    const supabase = await createClient();
    const { data: keptGoing, error } = await supabase.rpc("record_scheduling_progress", {
      p_run_id: runId,
      p_progress: progress,
      p_state: { ...next, title: state.title } as unknown as Record<string, unknown>,
    });

    if (error) {
      return { status: "failed", progress, message: error.message };
    }
    if (!keptGoing) {
      return { status: "cancelled", progress, message: "Generation was cancelled." };
    }

    return {
      status: "running",
      progress,
      unplaced: next.unplaced.length,
    };
  }

  const result = buildSchedulingResult(input, next);
  const supabase = await createClient();

  const titles = [state.title ?? generatedDraftTitle(runId)];
  const uniqueTitle = generatedDraftTitle(runId);
  if (titles[0] !== uniqueTitle) titles.push(uniqueTitle);

  let draftId: unknown = null;
  let error: { code?: string; message?: string } | null = null;
  for (const draftTitle of titles) {
    const attempt = await supabase.rpc("complete_scheduling_run", {
      p_run_id: runId,
      p_result: result as unknown as Record<string, unknown>,
      p_unplaced: result.unplaced as unknown as Record<string, unknown>[],
      p_title: draftTitle,
    });
    if (!attempt.error) {
      draftId = attempt.data;
      error = null;
      break;
    }
    error = attempt.error;
    // 23505 is the unarchived-draft title constraint; only a name clash is
    // worth one retry with the run-unique title before failing the run.
    if (error.code !== "23505") break;
  }

  if (error) {
    await supabase.rpc("fail_scheduling_run", {
      p_run_id: runId,
      p_error: error.message || "The generated draft could not be written.",
    });
    return {
      status: "failed",
      progress: 99,
      message:
        error.code === "23P01"
          ? "The engine produced an overlapping slot, so the draft was not written. Report this run."
          : error.message || "The generated draft could not be written.",
    };
  }

  revalidatePath("/institution/timetables");
  revalidatePath("/institution/timetables/generate");
  revalidatePath(`/institution/timetables/generate/${runId}`);
  revalidatePath(`/institution/timetables/drafts/${draftId}`);

  return {
    status: "completed",
    progress: 100,
    draftId: draftId as string,
    placed: result.stats.placedOfferings,
    unplaced: result.unplaced.length,
    score: result.score.total,
  };
}

export async function cancelGenerationAction(runId: string): Promise<GenerationStep> {
  const context = await requireTimetableAccess();
  const institutionId = context.membership.institutionId;
  if (!institutionId) return { status: "failed", progress: 0, message: "No active institution." };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("cancel_scheduling_run", { p_run_id: runId });
  if (error) {
    return { status: "failed", progress: 0, message: error.message };
  }

  revalidatePath(`/institution/timetables/generate/${runId}`);
  revalidatePath("/institution/timetables/generate");

  return {
    status: data === "cancelled" ? "cancelled" : "running",
    progress: 0,
    message: "Generation cancelled. No draft was written.",
  };
}
