"use client";

import { useActionState } from "react";
import { Loader2, Mail } from "lucide-react";
import {
  requestPasswordResetAction,
  type AuthFormState,
} from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const initialState: AuthFormState = { status: "idle" };

export function ForgotPasswordForm({ configured }: { configured: boolean }) {
  const [state, formAction, pending] = useActionState(
    requestPasswordResetAction,
    initialState,
  );

  return (
    <form action={formAction} className="space-y-4">
      <div className="space-y-1.5">
        <label htmlFor="email" className="text-xs font-semibold text-[#253451]">
          Email address
        </label>
        <div className="relative">
          <Mail className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder="you@institution.edu.ng"
            className="h-12 rounded-2xl pl-10"
          />
        </div>
      </div>

      {state.message && (
        <p
          role="status"
          className={
            state.status === "success"
              ? "rounded-xl border border-chart-4/30 bg-chart-4/10 px-3.5 py-2.5 text-xs text-chart-4"
              : "rounded-xl border border-destructive/25 bg-destructive/8 px-3.5 py-2.5 text-xs text-destructive"
          }
        >
          {state.message}
        </p>
      )}

      <Button
        type="submit"
        disabled={pending || !configured}
        className="h-12 w-full rounded-2xl text-[0.95rem]"
      >
        {pending && <Loader2 className="animate-spin" />}
        Send reset link
      </Button>
    </form>
  );
}
