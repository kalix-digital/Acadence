"use client";

import { useActionState, useEffect, useRef } from "react";
import {
  acceptInvitationAction,
  respondInvitationAction,
} from "@/app/invite/[token]/actions";
import { SubmitButton } from "@/components/shared/submit-button";
import { IDLE_FORM_STATE } from "@/lib/forms";

function Feedback({
  status,
  message,
}: {
  status: "idle" | "success" | "error";
  message?: string;
}) {
  if (!message) return null;
  return (
    <p
      role={status === "error" ? "alert" : "status"}
      className={
        status === "error"
          ? "rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
          : "rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300"
      }
    >
      {message}
    </p>
  );
}

export function InvitationDecisionForm({
  token,
  acceptLabel = "Accept invitation",
}: {
  token: string;
  acceptLabel?: string;
}) {
  const [state, formAction] = useActionState(
    respondInvitationAction,
    IDLE_FORM_STATE,
  );

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="token" value={token} />
      <Feedback status={state.status} message={state.message} />
      <div className="flex flex-wrap gap-2">
        <SubmitButton
          name="decision"
          value="accept"
          pendingLabel="Accepting…"
          className="h-10 flex-1 rounded-xl"
        >
          {acceptLabel}
        </SubmitButton>
        <SubmitButton
          name="decision"
          value="reject"
          variant="outline"
          pendingLabel="Declining…"
          className="h-10 rounded-xl"
        >
          Reject
        </SubmitButton>
      </div>
    </form>
  );
}

export function AutoAcceptInvitation({
  token,
  roleLabel,
}: {
  token: string;
  roleLabel: string;
}) {
  const [state, formAction] = useActionState(
    acceptInvitationAction,
    IDLE_FORM_STATE,
  );
  const formRef = useRef<HTMLFormElement>(null);
  const submitted = useRef(false);

  useEffect(() => {
    if (submitted.current) return;
    submitted.current = true;
    formRef.current?.requestSubmit();
  }, []);

  return (
    <form ref={formRef} action={formAction} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      <p className="text-sm text-muted-foreground">
        You already accepted this invitation as {roleLabel}. Finishing the setup…
      </p>
      <Feedback status={state.status} message={state.message} />
      <SubmitButton pendingLabel="Joining…" className="h-10 w-full rounded-xl">
        Join as {roleLabel}
      </SubmitButton>
    </form>
  );
}
