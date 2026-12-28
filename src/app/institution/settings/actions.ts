"use server";

import { revalidatePath } from "next/cache";
import { requireCapability } from "@/lib/auth/require";
import type { FormState } from "@/lib/forms";
import {
  parseInstitutionProfile,
  parseInstitutionSettings,
} from "@/lib/institutions/validation";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const LOGO_BUCKET = "branding";
const LOGO_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/svg+xml": "svg",
};
const MAX_LOGO_BYTES = 2 * 1024 * 1024;

/** Upload a new logo to the public branding bucket and return its URL. */
async function uploadLogo(
  institutionId: string,
  file: File,
): Promise<{ url: string } | { error: string }> {
  const extension = LOGO_TYPES[file.type];
  if (!extension) {
    return { error: "Upload a PNG, JPG, WebP or SVG image." };
  }
  if (file.size > MAX_LOGO_BYTES) {
    return { error: "The logo must be 2 MB or smaller." };
  }

  const admin = createAdminClient();
  const { data: bucket, error: bucketError } = await admin.storage.getBucket(LOGO_BUCKET);
  if (bucketError) {
    const { error: createError } = await admin.storage.createBucket(LOGO_BUCKET, {
      public: true,
      fileSizeLimit: MAX_LOGO_BYTES,
      allowedMimeTypes: Object.keys(LOGO_TYPES),
    });
    if (createError) {
      console.error("[settings] logo bucket setup failed", createError.message);
      return { error: "The logo could not be uploaded. Try again." };
    }
  } else if (!bucket?.public) {
    await admin.storage.updateBucket(LOGO_BUCKET, {
      public: true,
      fileSizeLimit: MAX_LOGO_BYTES,
      allowedMimeTypes: Object.keys(LOGO_TYPES),
    });
  }

  const path = `${institutionId}/logo-${Date.now()}.${extension}`;
  const { error: uploadError } = await admin.storage
    .from(LOGO_BUCKET)
    .upload(path, file, { contentType: file.type, cacheControl: "3600" });
  if (uploadError) {
    console.error("[settings] logo upload failed", uploadError.message);
    return { error: "The logo could not be uploaded. Try again." };
  }

  const { data } = admin.storage.from(LOGO_BUCKET).getPublicUrl(path);
  return { url: data.publicUrl };
}

export async function updateInstitutionProfileAction(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const context = await requireCapability("manage_institution");
  const institutionId = context.membership.institutionId;

  if (!institutionId) {
    return { status: "error", message: "No active institution selected." };
  }

  const parsed = parseInstitutionProfile(formData);
  if (!parsed.ok) {
    return {
      status: "error",
      message: "Check the highlighted fields and try again.",
      fieldErrors: parsed.errors,
    };
  }

  let logoUrl = parsed.data.logoUrl;
  const logoFile = formData.get("logoFile");
  if (logoFile instanceof File && logoFile.size > 0) {
    const uploaded = await uploadLogo(institutionId, logoFile);
    if ("error" in uploaded) {
      return {
        status: "error",
        message: "Check the highlighted fields and try again.",
        fieldErrors: { logoUrl: uploaded.error },
      };
    }
    logoUrl = uploaded.url;
  }

  // Status and slug are platform-level controls; the database trigger rejects
  // them for institution administrators, so they are not part of this update.
  const supabase = await createClient();
  const { error } = await supabase
    .from("institutions")
    .update({
      name: parsed.data.name,
      type: parsed.data.type,
      timezone: parsed.data.timezone,
      logo_url: logoUrl,
      brand_primary: parsed.data.brandPrimary,
      brand_accent: parsed.data.brandAccent,
    })
    .eq("id", institutionId);

  if (error) {
    console.error("[settings] profile update failed", error.message);
    return { status: "error", message: "The institution profile could not be saved." };
  }

  revalidatePath("/institution");
  revalidatePath("/institution/settings");
  return { status: "success", message: "Institution profile saved." };
}

export async function updateInstitutionSettingsAction(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const context = await requireCapability("manage_institution");
  const institutionId = context.membership.institutionId;

  if (!institutionId) {
    return { status: "error", message: "No active institution selected." };
  }

  const parsed = parseInstitutionSettings(formData);
  if (!parsed.ok) {
    return {
      status: "error",
      message: "Check the highlighted fields and try again.",
      fieldErrors: parsed.errors,
    };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("institution_settings")
    .update({
      working_days: parsed.data.workingDays,
      slot_minutes: parsed.data.slotMinutes,
      day_starts_at: parsed.data.dayStartsAt,
      day_ends_at: parsed.data.dayEndsAt,
      default_max_contact_hours: parsed.data.maxContactHours,
      allow_teaching_in_exams: parsed.data.allowTeachingInExams,
    })
    .eq("institution_id", institutionId);

  if (error) {
    console.error("[settings] academic defaults update failed", error.message);
    return { status: "error", message: "Academic defaults could not be saved." };
  }

  revalidatePath("/institution/settings");
  return { status: "success", message: "Academic defaults saved." };
}
