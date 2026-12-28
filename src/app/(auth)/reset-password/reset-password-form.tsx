"use client";

import { useActionState } from "react";
import { Loader2, Lock } from "lucide-react";
import { updatePasswordAction, type AuthFormState } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const initialState: AuthFormState = { status: "idle" };

export function ResetPasswordForm({ configured }: { configured: boolean }) {
  const [state, formAction, pending] = useActionState(
    updatePasswordAction,
    initialState,
  );

  return (
    <form action={formAction} className="space-y-4">
      <div className="space-y-1.5">
        <label htmlFor="password" className="text-xs font-semibold text-[#253451]">
          New password
        </label>
        <div className="relative">
          <Lock className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={10}
            className="h-12 rounded-2xl pl-10"
          />
        </div>
        <p className="text-[0.7rem] text-muted-foreground">
          At least 10 characters. A passphrase is better than a short password.
        </p>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="confirmPassword" className="text-xs font-semibold text-[#253451]">
          Confirm new password
        </label>
        <div className="relative">
          <Lock className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="confirmPassword"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            required
            minLength={10}
            className="h-12 rounded-2xl pl-10"
          />
        </div>
      </div>

      {state.status === "error" && state.message && (
        <p
          role="alert"
          className="rounded-xl border border-destructive/25 bg-destructive/8 px-3.5 py-2.5 text-xs text-destructive"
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
        Update password
      </Button>
    </form>
  );
}
