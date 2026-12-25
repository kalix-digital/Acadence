import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignUpForm } from "@/components/auth/sign-up-form";
import { isSupabaseConfigured } from "@/config/env";
import { activeInstitutionOptions, activeInstitutionBySlug } from "@/lib/institutions/signups";
import { apexChooserUrl } from "@/lib/site-url";
import { createAdminClient } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Student sign-up" };

export default async function StudentSignUpPage({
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
  return (
    <SignUpForm
      kind="student"
      configured={isSupabaseConfigured}
      institutions={institutions}
      programmes={programmes}
      defaultInstitutionId={locked?.id}
      lockInstitution={Boolean(locked)}
    />
  );
}