import type { Metadata } from "next";
import Link from "next/link";
import { GraduationCap, Mail, ShieldAlert } from "lucide-react";
import {
  AutoAcceptInvitation,
  InvitationDecisionForm,
} from "@/components/invite/accept-forms";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { Button } from "@/components/ui/button";
import { APP_NAME } from "@/config/site";
import { isSupabaseConfigured } from "@/config/env";
import { ROLE_LABELS } from "@/lib/auth/capabilities";
import { createClient } from "@/lib/supabase/server";
import type { InvitationPreview } from "@/types/database";

export const metadata: Metadata = { title: "Accept invitation" };

// The token is checked against the database on every request.
export const dynamic = "force-dynamic";

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="dashboard-surface flex min-h-svh flex-col items-center justify-center px-5 py-12">
      <Link href="/" className="mb-8 flex items-center gap-2.5">
        <span className="grid size-10 place-items-center rounded-xl bg-primary text-primary-foreground shadow-lg shadow-primary/30">
          <GraduationCap className="size-5" />
        </span>
        <span className="text-lg font-semibold tracking-tight">{APP_NAME}</span>
      </Link>
      <div className="w-full max-w-md rounded-2xl border border-border/70 bg-card/90 p-6 shadow-2xl shadow-primary/5">
        {children}
      </div>
      <p className="mt-6 text-xs text-muted-foreground">
        Access is by institutional invitation only.
      </p>
    </main>
  );
}

function Invalid({ title, message }: { title: string; message: string }) {
  return (
    <Shell>
      <span className="grid size-11 place-items-center rounded-xl bg-destructive/10 text-destructive ring-1 ring-destructive/25">
        <ShieldAlert className="size-5" />
      </span>
      <h1 className="mt-5 text-xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        {message}
      </p>
      <Button asChild variant="outline" className="mt-6 h-9 rounded-xl">
        <Link href="/sign-in">Go to sign in</Link>
      </Button>
    </Shell>
  );
}

export default async function InvitePage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { token } = await params;
  const query = await searchParams;

  if (!isSupabaseConfigured) {
    return (
      <Invalid
        title="Invitations are not available yet"
        message="Supabase is not configured for this environment. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY, then restart the app."
      />
    );
  }

  const supabase = await createClient();
  const [{ data: previewRows }, { data: auth }] = await Promise.all([
    supabase.rpc("invitation_preview", { p_token: token }),
    supabase.auth.getUser(),
  ]);

  const invitation = (previewRows?.[0] ?? null) as InvitationPreview | null;
  const user = auth.user;

  if (!invitation) {
    return (
      <Invalid
        title="This invitation link is not valid"
        message="Check that you copied the whole link from your invitation email, or ask your institution administrator for a new one."
      />
    );
  }

  if (invitation.state !== "pending") {
    const reason =
      invitation.state === "accepted"
        ? "This invitation has already been accepted. Sign in to open your institution workspace."
        : invitation.state === "declined"
          ? "You declined this invitation. Ask your institution administrator for a new one if you change your mind."
          : invitation.state === "revoked"
            ? "This invitation was revoked by the institution. Ask your administrator for a new one."
            : "This invitation has expired. Ask your institution administrator to send a new one.";

    return (
      <Invalid
        title={
          invitation.state === "accepted"
            ? "Invitation already used"
            : invitation.state === "declined"
              ? "Invitation declined"
              : "Invitation no longer active"
        }
        message={reason}
      />
    );
  }

  const roleLabel = ROLE_LABELS[invitation.role];
  const signInHref = `/sign-in?next=${encodeURIComponent(`/invite/${token}`)}&email=${encodeURIComponent(invitation.email)}`;
  const signedInEmail = user?.email?.toLowerCase() ?? null;
  const emailMatches = signedInEmail === invitation.email.toLowerCase();
  const signupKind = invitation.role === "student" ? "student" : "staff";

  return (
    <Shell>
      <p className="text-[0.7rem] font-medium uppercase tracking-[0.16em] text-muted-foreground">
        {invitation.institution_name}
      </p>
      <h1 className="mt-1 text-xl font-semibold tracking-tight">
        You have been invited as {roleLabel}
      </h1>
      <p className="mt-2 flex items-center gap-1.5 text-sm text-muted-foreground">
        <Mail className="size-3.5" /> {invitation.email}
      </p>

      {query.error === "accept" && (
        <p
          role="alert"
          className="mt-4 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          The invitation could not be accepted. Sign in with the invited address and try
          again, or ask your administrator for a new invitation.
        </p>
      )}

      <div className="mt-6">
        {!user && (
          <>
            <p className="mb-4 text-sm leading-relaxed text-muted-foreground">
              Accept or reject the invitation now.{" "}
              {invitation.has_account
                ? "You already have an account, so you will sign in to finish."
                : `You do not have an account yet. After you accept, you will sign up as ${signupKind} and confirm your email. Your role is assigned automatically after you confirm.`}
            </p>
            <InvitationDecisionForm
              token={token}
              acceptLabel={
                invitation.has_account
                  ? "Accept and sign in"
                  : `Accept and sign up as ${signupKind}`
              }
            />
            <div className="mt-4 text-center">
              <Link
                href={signInHref}
                className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
              >
                I already have an account
              </Link>
            </div>
          </>
        )}

        {user && emailMatches && (
          <>
            <p className="mb-4 text-sm text-muted-foreground">
              Signed in as <span className="text-foreground">{user.email}</span>.
              Accepting adds {invitation.institution_name} to your account as {roleLabel}.
            </p>
            {invitation.claimed_at ? (
              <AutoAcceptInvitation token={token} roleLabel={roleLabel} />
            ) : (
              <>
                <InvitationDecisionForm
                  token={token}
                  acceptLabel={`Accept as ${roleLabel}`}
                />
                <p className="mt-4 text-[0.7rem] leading-relaxed text-muted-foreground">
                  An administrator can change your role later.
                </p>
              </>
            )}
          </>
        )}

        {user && !emailMatches && (
          <>
            <p
              role="alert"
              className="rounded-xl border border-chart-5/30 bg-chart-5/10 px-3 py-2 text-xs text-chart-5"
            >
              You are signed in as {user.email}, but this invitation was issued
              to {invitation.email}. Sign out and sign in with the invited
              address.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <SignOutButton className="h-9 rounded-xl" />
              <Button asChild variant="ghost" className="h-9 rounded-xl">
                <Link href={signInHref}>Sign in with another account</Link>
              </Button>
            </div>
          </>
        )}
      </div>
    </Shell>
  );
}
