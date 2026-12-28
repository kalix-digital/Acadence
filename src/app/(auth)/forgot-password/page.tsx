import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, KeyRound } from "lucide-react";
import { ForgotPasswordForm } from "@/app/(auth)/forgot-password/forgot-password-form";
import { isSupabaseConfigured } from "@/config/env";

export const metadata: Metadata = { title: "Reset password" };

export default function ForgotPasswordPage() {
  return (
    <div className="mx-auto w-full max-w-[30rem]">
      <div className="rounded-[1.75rem] border border-white/80 bg-white/90 p-6 shadow-[0_30px_70px_-38px_rgba(10,22,48,0.45)] backdrop-blur-xl sm:p-8">
        <span className="grid size-11 place-items-center rounded-2xl bg-primary/10 text-primary">
          <KeyRound className="size-5" />
        </span>
        <h1 className="mt-5 font-heading text-[2rem] font-bold leading-[1.08] tracking-[-0.04em] text-[#071126]">
          Reset your password
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
          Enter the email address on your account and we will send a single-use reset
          link.
        </p>

        <div className="mt-6">
          <ForgotPasswordForm configured={isSupabaseConfigured} />
        </div>

        <Link
          href="/sign-in"
          className="mt-6 inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:text-primary"
        >
          <ArrowLeft className="size-3.5" /> Back to sign in
        </Link>
      </div>
    </div>
  );
}
