import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignUpForm } from "@/components/auth/sign-up-form";
import { isSupabaseConfigured } from "@/config/env";
import { getInvitationForSignup } from "@/lib/institutions/invitations";
import { activeInstitutionOptions, activeInstitutionBySlug } from "@/lib/institutions/signups";
import { apexChooserUrl } from "@/lib/site-url";
import type { StaffType } from "@/types/database";

export const metadata: Metadata = { title: "Staff sign-up" };

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function StaffSignUpPage({
  searchParams,
}: {
  searchParams: Promise<{
    institution?: string | string[];
    invite?: string | string[];
    email?: string | string[];
    staffType?: string | string[];
  }>;
}) {
  const params = await searchParams;
  const inviteToken = first(params.invite)?.trim() ?? "";
  const preview = inviteToken ? await getInvitationForSignup(inviteToken) : null;
  const pendingInvite = preview && preview.state === "pending" ? preview : null;

  if (pendingInvite && pendingInvite.role === "student") {
    const query = new URLSearchParams({
      invite: inviteToken,
      institution: pendingInvite.institution_slug,
      email: pendingInvite.email,
    });
    redirect(`/sign-up/student?${query.toString()}`);
  }

  let locked: { id: string; name: string; slug: string } | null = null;
  if (pendingInvite) {
    locked = {
      id: pendingInvite.institution_id,
      name: pendingInvite.institution_name,
      slug: pendingInvite.institution_slug,
    };
  } else {
    const institutionSlug = first(params.institution);
    if (institutionSlug) {
      locked = await activeInstitutionBySlug(institutionSlug);
      if (!locked) redirect(await apexChooserUrl());
    }
  }

  const institutions = locked ? [locked] : await activeInstitutionOptions();
  const requestedStaffType = first(params.staffType);
  const defaultStaffType: StaffType =
    requestedStaffType === "teaching" || requestedStaffType === "non_teaching"
      ? requestedStaffType
      : pendingInvite
        ? pendingInvite.role === "lecturer"
          ? "teaching"
          : "non_teaching"
        : "teaching";
  const defaultEmail = pendingInvite?.email ?? first(params.email)?.trim() ?? "";

  return (
    <SignUpForm
      kind="staff"
      configured={isSupabaseConfigured}
      institutions={institutions}
      defaultInstitutionId={locked?.id}
      lockInstitution={Boolean(locked)}
      defaultEmail={defaultEmail}
      inviteToken={pendingInvite ? inviteToken : ""}
      defaultStaffType={defaultStaffType}
    />
  );
}
