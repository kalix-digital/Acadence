import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignUpForm } from "@/components/auth/sign-up-form";
import { isSupabaseConfigured } from "@/config/env";
import { getInvitationForSignup } from "@/lib/institutions/invitations";
import { activeInstitutionOptions, activeInstitutionBySlug } from "@/lib/institutions/signups";
import { apexChooserUrl } from "@/lib/site-url";
import { createAdminClient } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Student sign-up" };

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function StudentSignUpPage({
  searchParams,
}: {
  searchParams: Promise<{
    institution?: string | string[];
    invite?: string | string[];
    email?: string | string[];
  }>;
}) {
  const params = await searchParams;
  const inviteToken = first(params.invite)?.trim() ?? "";
  const preview = inviteToken ? await getInvitationForSignup(inviteToken) : null;
  const pendingInvite = preview && preview.state === "pending" ? preview : null;

  if (pendingInvite && pendingInvite.role !== "student") {
    const query = new URLSearchParams({
      invite: inviteToken,
      institution: pendingInvite.institution_slug,
      email: pendingInvite.email,
    });
    redirect(`/sign-up/staff?${query.toString()}`);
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

  let programmes: { id: string; name: string; code: string; institutionId: string }[] = [];
  if (isSupabaseConfigured) {
    const supabase = createAdminClient();
    const { data } = await supabase
      .from("programmes")
      .select("id, name, code, institution_id")
      .is("archived_at", null)
      .order("name");
    programmes = ((data ?? []) as {
      id: string;
      name: string;
      code: string;
      institution_id: string;
    }[]).map((row) => ({
      id: row.id,
      name: row.name,
      code: row.code,
      institutionId: row.institution_id,
    }));
  }
  const defaultEmail = pendingInvite?.email ?? first(params.email)?.trim() ?? "";

  return (
    <SignUpForm
      kind="student"
      configured={isSupabaseConfigured}
      institutions={institutions}
      programmes={programmes}
      defaultInstitutionId={locked?.id}
      lockInstitution={Boolean(locked)}
      defaultEmail={defaultEmail}
      inviteToken={pendingInvite ? inviteToken : ""}
    />
  );
}
