"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireMember } from "@/lib/auth/require";
import { createAdminClient } from "@/lib/supabase/admin";

export async function requestProgrammeAction(formData: FormData) {
  const context = await requireMember();
  const institutionId = String(formData.get("institutionId") ?? "");
  const studentId = String(formData.get("studentId") ?? "");
  const title = String(formData.get("title") ?? "").trim();

  if (!institutionId || !studentId || title.length < 2) {
    redirect("/student/profile?error=Enter+a+valid+programme+title.");
  }

  const admin = createAdminClient();
  const { error } = await admin.from("programme_requests").insert({
    institution_id: institutionId,
    student_id: studentId,
    user_id: context.user.id,
    title,
    status: "pending",
  });

  if (error) {
    redirect(`/student/profile?error=${encodeURIComponent(error.message)}`);
  }

  revalidatePath("/student/profile");
  redirect("/student/profile?submitted=1");
}
