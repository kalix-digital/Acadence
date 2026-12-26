import { redirect } from "next/navigation";

export default async function LecturerSignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ institution?: string | string[] }>;
}) {
  const params = await searchParams;
  const institution = Array.isArray(params.institution)
    ? params.institution[0]
    : params.institution;
  redirect(
    institution
      ? `/sign-up/staff?institution=${encodeURIComponent(institution)}`
      : "/sign-up/staff",
  );
}
