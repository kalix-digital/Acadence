import type { Metadata } from "next";
import { SignUpForm } from "@/components/auth/sign-up-form";
import { isSupabaseConfigured } from "@/config/env";

export const metadata: Metadata = { title: "Institution sign-up" };

export default function InstitutionSignUpPage() {
  return <SignUpForm kind="institution" configured={isSupabaseConfigured} institutions={[]} />;
}
