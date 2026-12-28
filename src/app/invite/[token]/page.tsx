import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { GraduationCap, Mail, ShieldAlert } from "lucide-react";
import {
  AutoAcceptInvitation,
  InvitationDecisionForm,
} from "@/components/invite/accept-forms";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { Button } from "@/components/ui/button";
import { APP_NAME } from "@/config/site";
import { COVER_IMAGES } from "@/config/visuals";
import { isSupabaseConfigured } from "@/config/env";
import { ROLE_LABELS } from "@/lib/auth/capabilities";
import { createClient } from "@/lib/supabase/server";
import type { InvitationPreview } from "@/types/database";

export const metadata: Metadata = { title: "Accept invitation" };

// The token is checked against the database on every request.
export const dynamic = "force-dynamic";

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="relative flex min-h-svh items-center justify-center overflow-hidden bg-[linear-gradient(160deg,#EEF5FF_0%,#F8FAFF_50%,#EAF2FF_100%)] px-4 py-8 sm:px-6 sm:py-12">
      <div aria-hidden className="orvia-grid-pattern pointer-events-none absolute inset-0 opacity-70" />
      <div className="relative w-full max-w-md">
        <Link href="/" className="mb-6 flex w-fit items-center gap-2.5">
          <span className="grid size-10 place-items-center rounded-[0.85rem] bg-gradient-to-br from-[#4A85FF] to-[#2153DA] text-white shadow-lg shadow-primary/30">
            <GraduationCap className="size-5" />
          </span>
          <span className="orvia-wordmark text-[1.35rem] font-bold text-[#071126]">{APP_NAME}</span>
        </Link>

        <div className="overflow-hidden rounded-[1.75rem] border border-white/80 bg-white/92 shadow-[0_36px_80px_-40px_rgba(10,22,48,0.45)] backdrop-blur-xl">
          <div className="relative h-36 overflow-hidden bg-[#081327]">
            <Image
              src={COVER_IMAGES.campusHall}
              alt="Columned university hall at golden hour"
              fill
              priority
              sizes="(min-width: 448px) 448px, 100vw"
              className="object-cover object-center"
            />
            <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#061025]/85 via-[#061025]/25 to-transparent" />
            <p className="absolute bottom-4 left-5 text-[0.62rem] font-bold uppercase tracking-[0.18em] text-white/75">
              You&apos;re invited to Orvia
            </p>
          </div>
          <div className="p-6">{children}</div>
        </div>

        <p className="mt-6 text-center text-xs text-muted-foreground">
          Access is by institutional invitation only.
        </p>
      </div>
    </main>
  );
}

function Invalid({ title, message }: { title: string; message: string }) {
  return (
    <Shell>
      <span className="grid size-11 place-items-center rounded-2xl bg-destructive/10 text-destructive ring-1 ring-destructive/20">
        <ShieldAlert className="size-5" />
      </span>
      <h1 className="mt-5 font-heading text-[1.65rem] font-bold leading-tight tracking-[-0.035em] text-[#071126]">{title}</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        {message}
      </p>
      <Button asChild variant="outline" className="mt-6 h-10 rounded-xl">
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
      <p className="text-[0.66rem] font-bold uppercase tracking-[0.16em] text-primary">
        {invitation.institution_name}
      </p>
      <h1 className="mt-1.5 font-heading text-[1.65rem] font-bold leading-tight tracking-[-0.035em] text-[#071126]">
        You have been invited as {roleLabel}
      </h1>
      <p className="mt-2 flex items-center gap-1.5 text-sm text-muted-foreground">
        <Mail className="size-3.5" /> {invitation.email}
      </p>

      {query.error === "accept" && (
        <p
          role="alert"
          className="mt-4 rounded-xl border border-destructive/25 bg-destructive/8 px-3.5 py-2.5 text-xs text-destructive"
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
              className="rounded-xl border border-chart-5/30 bg-chart-5/10 px-3.5 py-2.5 text-xs text-chart-5"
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
