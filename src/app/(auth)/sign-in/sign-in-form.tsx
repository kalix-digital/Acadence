"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Loader2, Building2, Mail, Lock } from "lucide-react";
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
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="next" value={next} />

      {/* Institution identifier */}
      <div className="relative">
        <Building2 className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          id="institution"
          name="institution"
          type="text"
          autoComplete="organization"
          placeholder="Institution identifier"
          className="h-11 rounded-xl pl-10"
        />
      </div>

      {/* Email / student ID */}
      <div className="relative">
        <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={defaultEmail || undefined}
          placeholder="Email / student ID"
          className="h-11 rounded-xl pl-10"
        />
      </div>

      {/* Password */}
      <div className="relative">
        <Lock className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          placeholder="Password"
          className="h-11 rounded-xl pl-10 pr-28"
        />
        <Link
          href="/forgot-password"
          className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-primary hover:underline"
        >
          Forgot password?
        </Link>
      </div>

      {state.status === "error" && (
        <p
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          {state.message}
        </p>
      )}

      <Button
        type="submit"
        disabled={pending || !configured}
        className="h-11 w-full rounded-full bg-primary text-primary-foreground hover:bg-primary/90"
      >
        {pending && <Loader2 className="animate-spin" />}
        Sign in
      </Button>

      {!configured && (
        <p className="rounded-xl border border-chart-5/30 bg-chart-5/10 px-3 py-2 text-xs text-chart-5">
          Supabase is not configured. Add your project URL and anon key to
          <span className="font-mono"> .env.local</span> to enable sign-in.
        </p>
      )}
    </form>
  );
}