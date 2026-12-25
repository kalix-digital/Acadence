import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignUpForm } from "@/components/auth/sign-up-form";
import { isSupabaseConfigured } from "@/config/env";
import { activeInstitutionOptions, activeInstitutionBySlug } from "@/lib/institutions/signups";
import { apexChooserUrl } from "@/lib/site-url";

export const metadata: Metadata = { title: "Lecturer sign-up" };

export default async function LecturerSignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ institution?: string }>;
}) {
  const params = await searchParams;

  let locked: { id: string; name: string; slug: string } | null = null;
  if (params.institution) {
    locked = await activeInstitutionBySlug(params.institution);
    if (!locked) redirect(await apexChooserUrl());
  }

  const institutions = locked ? [locked] : await activeInstitutionOptions();
  return (
    <SignUpForm
      kind="lecturer"
      configured={isSupabaseConfigured}
      institutions={institutions}
      defaultInstitutionId={locked?.id}
      lockInstitution={Boolean(locked)}
    />
  );
}