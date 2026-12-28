"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Loader2, Mail, Lock } from "lucide-react";
import { signInAction, type AuthFormState } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const initialState: AuthFormState = { status: "idle" };

export function SignInForm({
  next,
  configured,
  defaultEmail = "",
}: {
  next: string;
  configured: boolean;
  defaultEmail?: string;
}) {
  const [state, formAction, pending] = useActionState(signInAction, initialState);

  return (
    <form action={formAction} className="space-y-3.5">
      <input type="hidden" name="next" value={next} />

      <div className="space-y-1.5">
        <label htmlFor="email" className="text-xs font-semibold text-[#253451]">
          Email / student ID
        </label>
        <div className="relative">
          <Mail className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            defaultValue={defaultEmail || undefined}
            placeholder="Email / student ID"
            className="h-12 rounded-2xl pl-10"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="password" className="text-xs font-semibold text-[#253451]">
            Password
          </label>
          <Link
            href="/forgot-password"
            className="text-xs font-medium text-primary underline-offset-4 hover:underline"
          >
            Forgot password?
          </Link>
        </div>
        <div className="relative">
          <Lock className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            placeholder="Password"
            className="h-12 rounded-2xl pl-10"
          />
        </div>
      </div>

      {state.status === "error" && (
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
        Sign in
      </Button>

      {!configured && (
        <p className="rounded-xl border border-chart-5/30 bg-chart-5/10 px-3.5 py-2.5 text-xs text-chart-5">
          Supabase is not configured. Add your project URL and anon key to
          <span className="font-mono"> .env.local</span> to enable sign-in.
        </p>
      )}
    </form>
  );
}
