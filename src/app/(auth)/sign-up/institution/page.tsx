import { redirect } from "next/navigation";

export default function InstitutionSignUpRedirect() {
  redirect("/register-institution");
}