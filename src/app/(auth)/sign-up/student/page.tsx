import type { Metadata } from "next";
import { SignUpForm } from "@/components/auth/sign-up-form";
import { isSupabaseConfigured } from "@/config/env";
import { activeInstitutionOptions } from "@/lib/institutions/signups";

export const metadata: Metadata = { title: "Student sign-up" };

export default async function StudentSignUpPage() {
  const institutions = await activeInstitutionOptions();
  return (
    <SignUpForm
      kind="student"
      configured={isSupabaseConfigured}
      institutions={institutions}
    />
  );
}
