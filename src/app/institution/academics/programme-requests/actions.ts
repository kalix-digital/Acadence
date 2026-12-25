"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireCapability } from "@/lib/auth/require";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

function destination(params: Record<string, string>) {
  return `/institution/academics/programme-requests?${new URLSearchParams(params).toString()}`;
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export async function approveProgrammeRequestAction(formData: FormData) {
  await requireCapability("manage_academics");
  const requestId = String(formData.get("requestId") ?? "");
  const institutionId = String(formData.get("institutionId") ?? "");
  const departmentId = String(formData.get("departmentId") ?? "");

  if (!requestId || !institutionId || !departmentId) {
    redirect(destination({ error: "Choose a department for the programme." }));
  }

  const supabase = await createClient();
  const admin = createAdminClient();

  const { data: request } = await admin
    .from("programme_requests")
    .select("*")
    .eq("id", requestId)
    .eq("institution_id", institutionId)
    .maybeSingle();

  if (!request) {
    redirect(destination({ error: "That request does not exist." }));
  }

  const title = String((request as { title: string }).title).trim();
  const base = slugify(title).toUpperCase().replace(/-/g, "").slice(0, 8) || "PROG";
  const suffix = String(requestId).replace(/-/g, "").slice(0, 4).toUpperCase();
  let code = `${base}${suffix}`;

  // Avoid a duplicate programme code within the institution.
  const { data: existing } = await admin
    .from("programmes")
    .select("code")
    .eq("institution_id", institutionId);
  const taken = new Set(
    ((existing ?? []) as { code: string }[]).map((row) => row.code.toUpperCase()),
  );
  let counter = 1;
  while (taken.has(code.toUpperCase())) {
    code = `${base}${suffix}${counter}`;
    counter += 1;
  }

  // Create the programme, retrying on a code collision.
  let programme: { id: string } | null = null;
  let programmeError: { message: string } | null = null;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const attemptCode =
      attempt === 0 ? code : `${base}${suffix}${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const { data, error } = await admin
      .from("programmes")
      .insert({
        institution_id: institutionId,
        department_id: departmentId,
        code: attemptCode,
        name: title,
        level: "undergraduate",
        duration_years: 4,
      })
      .select("id")
      .single();
    if (!error && data) {
      programme = data as { id: string };
      programmeError = null;
      break;
    }
    programmeError = error as { message: string } | null;
    if (!/duplicate|unique/i.test(error?.message ?? "")) {
      break;
    }
  }

  if (programmeError || !programme) {
    redirect(destination({ error: programmeError?.message ?? "Could not create the programme." }));
  }

  const programmeId = (programme as { id: string }).id;

  // Link the student if present.
  const studentId = (request as { student_id: string | null }).student_id;
  if (studentId) {
    await admin
      .from("students")
      .update({ programme_id: programmeId })
      .eq("id", studentId)
      .eq("institution_id", institutionId);
  }

  await admin
    .from("programme_requests")
    .update({
      status: "approved",
      created_programme_id: programmeId,
      reviewed_by: (await supabase.auth.getUser()).data.user?.id ?? null,
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", requestId);

  revalidatePath("/institution/academics/programme-requests");
  revalidatePath("/institution/academics/programmes");
  revalidatePath("/institution/academics/students");
  redirect(destination({ approved: "1" }));
}

export async function rejectProgrammeRequestAction(formData: FormData) {
  await requireCapability("manage_academics");
  const requestId = String(formData.get("requestId") ?? "");
  if (!requestId) {
    redirect(destination({ error: "Choose a request to reject." }));
  }
  const admin = createAdminClient();
  await admin
    .from("programme_requests")
    .update({ status: "rejected", reviewed_at: new Date().toISOString() })
    .eq("id", requestId);
  revalidatePath("/institution/academics/programme-requests");
  redirect(destination({ rejected: "1" }));
}
