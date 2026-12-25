import type { Metadata } from "next";
import { SignUpForm } from "@/components/auth/sign-up-form";
import { isSupabaseConfigured } from "@/config/env";

export const metadata: Metadata = { title: "Register an institution" };

export default function RegisterInstitutionPage() {
  return <SignUpForm kind="institution" configured={isSupabaseConfigured} institutions={[]} />;
}