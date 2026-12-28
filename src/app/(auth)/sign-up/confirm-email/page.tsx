import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Confirm your email" };

const KIND_COPY = {
  student: {
    label: "Your student request is waiting for approval.",
    approval:
      "Your institution reviews your request and links your student record. You get access after approval.",
  },
  staff: {
    label: "Your staff request is waiting for approval.",
    approval:
      "Your institution reviews your request. Teaching staff are matched to the staff roster. You get access after approval.",
  },
  lecturer: {
    label: "Your staff request is waiting for approval.",
    approval:
      "Your institution reviews your claim and links your staff record. You get access after approval.",
  },
  institution: {
    label: "Your institution application is waiting for approval.",
    approval:
      "A platform super admin reviews your institution before it is activated.",
  },
} as const;

type SignUpKind = keyof typeof KIND_COPY;

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function ConfirmEmailPage({
  searchParams,
}: {
  searchParams: Promise<{
    email?: string | string[];
    kind?: string | string[];
    invite?: string | string[];
  }>;
}) {
  const params = await searchParams;
  const email = first(params.email)?.trim();
  const kindParam = first(params.kind);
  const invited = Boolean(first(params.invite));
  const copy =
    kindParam === "student" || kindParam === "staff" || kindParam === "lecturer" || kindParam === "institution"
      ? KIND_COPY[kindParam as SignUpKind]
      : null;

  return (
    <div className="mx-auto w-full max-w-[36rem]">
      <div className="rounded-[1.75rem] border border-white/80 bg-white/90 p-6 shadow-[0_30px_70px_-38px_rgba(10,22,48,0.45)] backdrop-blur-xl sm:p-8">
        <span className="grid size-12 place-items-center rounded-2xl bg-gradient-to-br from-[#E9F1FF] to-[#DCEAFF] text-primary ring-1 ring-primary/10">
          <MailCheck className="size-5" />
        </span>
        <h1 className="mt-5 font-heading text-[2rem] font-bold leading-[1.08] tracking-[-0.04em] text-[#071126]">
          Sign-up received
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {invited
            ? "Your account was created. Confirm your email first, then your invited role is assigned."
            : "Your account was created. Confirm your email first, then wait for approval."}
        </p>

        <ol className="mt-7 space-y-3">
          <li className="flex gap-3.5 rounded-2xl border border-primary/25 bg-gradient-to-r from-[#EAF2FF] to-[#F7FAFF] p-4">
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
              1
            </span>
            <div>
              <p className="font-heading text-sm font-semibold text-[#071126]">Confirm your email first</p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                We sent a confirmation link to{" "}
                {email ? (
                  <span className="font-semibold text-foreground">{email}</span>
                ) : (
                  "your email address"
                )}
                . Open that link to confirm your email. You cannot continue until you
                confirm it.
              </p>
            </div>
          </li>
          <li className="flex gap-3.5 rounded-2xl border border-border/80 bg-white p-4">
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-muted text-xs font-bold text-muted-foreground">
              2
            </span>
            <div>
              <p className="font-heading text-sm font-semibold text-[#071126]">
                {invited ? "Your invited role is assigned" : "Wait for request approval"}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                {invited
                  ? "You accepted the invitation. After you confirm your email, your invited role is assigned automatically."
                  : copy?.approval ??
                    "Your request is reviewed before access is granted."}
              </p>
            </div>
          </li>
          <li className="flex gap-3.5 rounded-2xl border border-border/80 bg-white p-4">
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-muted text-xs font-bold text-muted-foreground">
              3
            </span>
            <div>
              <p className="font-heading text-sm font-semibold text-[#071126]">Sign in to continue</p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                {invited
                  ? "After you confirm your email, sign in with your email address and password to open your workspace."
                  : "After approval, sign in with your email address and password to open your dashboard. You can also sign in after confirming your email to check your application status."}
              </p>
            </div>
          </li>
        </ol>

        {copy && !invited && (
          <p className="mt-4 rounded-2xl border border-border/70 bg-muted/40 px-4 py-3 text-xs text-muted-foreground">
            {copy.label}
          </p>
        )}

        <div className="mt-7 grid gap-2 sm:grid-cols-2">
          <Button asChild className="h-11 rounded-2xl">
            <Link href="/sign-in">
              Go to sign in <ArrowRight className="size-4" />
            </Link>
          </Button>
          <Button asChild variant="outline" className="h-11 rounded-2xl">
            <Link href="/sign-up">Back to sign-up</Link>
          </Button>
        </div>

        <p className="mt-6 text-xs leading-relaxed text-muted-foreground">
          If you do not see the email, check your spam or junk folder. The confirmation
          link expires, so use it soon.
        </p>
      </div>
    </div>
  );
}
