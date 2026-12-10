import type { Metadata } from "next";
import { SignUpForm } from "@/components/auth/sign-up-form";
import { isSupabaseConfigured } from "@/config/env";
import { activeInstitutionOptions } from "@/lib/institutions/signups";

export const metadata: Metadata = { title: "Lecturer sign-up" };

export default async function LecturerSignUpPage() {
  const institutions = await activeInstitutionOptions();
  return (
    <SignUpForm
      kind="lecturer"
      configured={isSupabaseConfigured}
      institutions={institutions}
    />
  );
}
