import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { ResetPasswordForm } from "@/app/(auth)/reset-password/reset-password-form";
import { isSupabaseConfigured } from "@/config/env";

export const metadata: Metadata = { title: "Choose a new password" };

export default function ResetPasswordPage() {
  return (
    <div className="mx-auto w-full max-w-[30rem]">
      <div className="rounded-[1.75rem] border border-white/80 bg-white/90 p-6 shadow-[0_30px_70px_-38px_rgba(10,22,48,0.45)] backdrop-blur-xl sm:p-8">
        <span className="grid size-11 place-items-center rounded-2xl bg-[#12B8A6]/12 text-[#0A8E80]">
          <ShieldCheck className="size-5" />
        </span>
        <h1 className="mt-5 font-heading text-[2rem] font-bold leading-[1.08] tracking-[-0.04em] text-[#071126]">
          Choose a new password
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
          Your reset link signs you in for this change only. After updating, you will
          be taken to your dashboard.
        </p>

        <div className="mt-6">
          <ResetPasswordForm configured={isSupabaseConfigured} />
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
