import type { Metadata } from "next";
import { SignUpForm } from "@/components/auth/sign-up-form";
import { isSupabaseConfigured } from "@/config/env";
import { activeInstitutionOptions } from "@/lib/institutions/signups";
import { createAdminClient } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Student sign-up" };

export default async function StudentSignUpPage() {
  const institutions = await activeInstitutionOptions();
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
    />
  );
}
