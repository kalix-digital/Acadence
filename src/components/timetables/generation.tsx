"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Square } from "lucide-react";
import {
  advanceGenerationAction,
  cancelGenerationAction,
  type GenerationStep,
} from "@/app/institution/timetables/generate/actions";

/**
 * Drives a generation run one chunk at a time. Each call is a resumable server
 * step, so the browser tab can close and the run page resumes from the stored
 * checkpoint. Progress and cancellation come from the run row, not the client.
 */
export function GenerationMonitor({
  runId,
  initial,
}: {
  runId: string;
  initial: GenerationStep;
}) {
  const router = useRouter();
  const [step, setStep] = useState<GenerationStep>(initial);
  const [cancelling, setCancelling] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    // Strict mode runs an effect twice; the guard keeps one driver per page.
    // The loop is intentionally not cancelled on unmount: an in-flight chunk
    // must finish writing its checkpoint, and reopening resumes from it.
    if (started.current || initial.status !== "running") return;
    started.current = true;

    async function drive() {
      let current: GenerationStep = initial;
      while (current.status === "running") {
        current = await advanceGenerationAction(runId);
        setStep(current);
      }
      router.refresh();
    }

    drive().catch(() => {
      setStep({
        status: "failed",
        progress: 0,
        message: "The run stopped unexpectedly. Reopen it to resume from the last checkpoint.",
      });
    });
  }, [initial, runId, router]);

  const running = step.status === "running";

  async function cancel() {
    setCancelling(true);
    const next = await cancelGenerationAction(runId);
    setCancelling(false);
    setStep(next);
    router.refresh();
  }

  return (
    <div className="space-y-3 rounded-xl border border-border/70 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm">
          {running ? (
            <>
              <Loader2 className="size-4 animate-spin text-primary" />
              <span>Placing offerings and checking hard constraints…</span>
            </>
          ) : (
            <span>{step.message ?? "Generation stopped."}</span>
          )}
        </div>
        <span className="text-xs tabular-nums text-muted-foreground">{step.progress}%</span>
      </div>

      <div className="h-2 overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-primary transition-[width] duration-300"
          style={{ width: `${Math.max(2, step.progress)}%` }}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>
          Runs on the server in resumable steps. Closing this page does not cancel the run;
          reopening it resumes from the last checkpoint.
        </span>
        <button
          type="button"
          onClick={cancel}
          disabled={!running || cancelling}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border/70 px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50"
        >
          <Square className="size-3" />
          {cancelling ? "Cancelling…" : "Cancel run"}
        </button>
      </div>
    </div>
  );
}
