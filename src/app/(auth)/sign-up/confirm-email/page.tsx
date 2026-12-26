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
    <div>
      <span className="grid size-11 place-items-center rounded-xl bg-primary/10 text-primary">
        <MailCheck className="size-5" />
      </span>
      <h1 className="mt-4 text-2xl font-semibold tracking-tight">Sign-up received</h1>
      <p className="mt-1.5 text-sm text-muted-foreground">
        {invited
          ? "Your account was created. Confirm your email first, then your invited role is assigned."
          : "Your account was created. Confirm your email first, then wait for approval."}
      </p>

      <ol className="mt-7 space-y-3">
        <li className="flex gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4">
          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
            1
          </span>
          <div>
            <p className="text-sm font-medium">Confirm your email first</p>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
              We sent a confirmation link to{" "}
              {email ? (
                <span className="font-medium text-foreground">{email}</span>
              ) : (
                "your email address"
              )}
              . Open that link to confirm your email. You cannot continue until you
              confirm it.
            </p>
          </div>
        </li>
        <li className="flex gap-3 rounded-xl border border-border/70 p-4">
          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold text-muted-foreground">
            2
          </span>
          <div>
            <p className="text-sm font-medium">
              {invited ? "Your invited role is assigned" : "Wait for request approval"}
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
              {invited
                ? "You accepted the invitation. After you confirm your email, your invited role is assigned automatically."
                : copy?.approval ??
                  "Your request is reviewed before access is granted."}
            </p>
          </div>
        </li>
        <li className="flex gap-3 rounded-xl border border-border/70 p-4">
          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold text-muted-foreground">
            3
          </span>
          <div>
            <p className="text-sm font-medium">Sign in to continue</p>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
              {invited
                ? "After you confirm your email, sign in with your email address and password to open your workspace."
                : "After approval, sign in with your email address and password to open your dashboard. You can also sign in after confirming your email to check your application status."}
            </p>
          </div>
        </li>
      </ol>

      {copy && !invited && (
        <p className="mt-4 rounded-xl border border-border/70 bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
          {copy.label}
        </p>
      )}

      <div className="mt-7 space-y-2">
        <Button asChild className="h-10 w-full rounded-xl">
          <Link href="/sign-in">
            Go to sign in <ArrowRight className="size-4" />
          </Link>
        </Button>
        <Button asChild variant="outline" className="h-10 w-full rounded-xl">
          <Link href="/sign-up">Back to sign-up</Link>
        </Button>
      </div>

      <p className="mt-6 text-xs leading-relaxed text-muted-foreground">
        If you do not see the email, check your spam or junk folder. The confirmation
        link expires, so use it soon.
      </p>
    </div>
  );
}
