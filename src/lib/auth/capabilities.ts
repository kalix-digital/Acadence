import type { MembershipRole } from "@/types/database";

export type Capability =
  | "view_institution_dashboard"
  | "manage_institution"
  | "manage_members"
  | "manage_academics"
  | "manage_facilities"
  | "manage_timetables"
  | "publish_timetables"
  | "manage_workload"
  | "view_analytics"
  | "manage_billing"
  | "view_audit"
  | "manage_platform"
  | "approve_institutions"
  | "manage_signups"
  | "import_roster"
  | "post_lecture_notice"
  | "use_ai_assistant"
  | "view_own_timetable"
  | "view_own_workload"
  | "view_calendar";

/**
 * Single source of truth for what a role may do. The database enforces the
 * tenant boundary with RLS; this map drives server checks and navigation.
 * Keep it aligned with the permission matrix in docs/03-requirements/PRD.md §2.2.
 *
 * Phase 9.5 splits the platform: `super_admin` sits above `platform_staff`.
 * Platform staff run setup for any tenant, while the institution keeps
 * publishing, workload approval, branding, billing and its own members.
 */
export const ROLE_CAPABILITIES: Record<MembershipRole, readonly Capability[]> = {
  super_admin: [
    "manage_platform",
    "approve_institutions",
    "manage_signups",
    "view_institution_dashboard",
    "manage_institution",
    "manage_members",
    "manage_academics",
    "manage_facilities",
    "manage_timetables",
    "publish_timetables",
    "manage_workload",
    "import_roster",
    "post_lecture_notice",
    "view_analytics",
    "manage_billing",
    "view_audit",
    "view_own_timetable",
    "view_own_workload",
    "view_calendar",
  ],
  platform_staff: [
    "manage_platform",
    "manage_signups",
    "view_institution_dashboard",
    "manage_members",
    "manage_academics",
    "manage_facilities",
    "manage_timetables",
    "publish_timetables",
    "manage_workload",
    "import_roster",
    "post_lecture_notice",
    "view_analytics",
    "view_audit",
    "view_own_timetable",
    "view_own_workload",
    "view_calendar",
  ],
  institution_admin: [
    "view_institution_dashboard",
    "manage_institution",
    "manage_members",
    "manage_academics",
    "manage_facilities",
    "manage_timetables",
    "publish_timetables",
    "manage_workload",
    "manage_signups",
    "import_roster",
    "post_lecture_notice",
    "view_analytics",
    "manage_billing",
    "view_audit",
    "view_own_timetable",
    "view_own_workload",
    "view_calendar",
  ],
  faculty_admin: [
    "view_institution_dashboard",
    "manage_academics",
    "manage_facilities",
    "manage_timetables",
    "publish_timetables",
    "manage_workload",
    "post_lecture_notice",
    "view_analytics",
    "view_own_timetable",
    "view_own_workload",
    "view_calendar",
  ],
  department_admin: [
    "view_institution_dashboard",
    "manage_academics",
    "manage_timetables",
    "manage_workload",
    "post_lecture_notice",
    "view_analytics",
    "view_own_timetable",
    "view_own_workload",
    "view_calendar",
  ],
  staff: [
    "view_calendar",
    "use_ai_assistant",
  ],
  lecturer: [
    "post_lecture_notice",
    "view_own_timetable",
    "view_own_workload",
    "view_calendar",
    "use_ai_assistant",
  ],
  student: ["view_own_timetable", "view_calendar", "use_ai_assistant"],
};

export const ROLE_LABELS: Record<MembershipRole, string> = {
  super_admin: "Platform Super Admin",
  platform_staff: "Platform Staff",
  institution_admin: "Institution Admin",
  faculty_admin: "Faculty Admin",
  department_admin: "Department Admin",
  staff: "Staff",
  lecturer: "Lecturer",
  student: "Student",
};

export function capabilitiesFor(role: MembershipRole): Capability[] {
  return [...ROLE_CAPABILITIES[role]];
}

export function can(
  role: MembershipRole | null | undefined,
  capability: Capability,
): boolean {
  if (!role) return false;
  return ROLE_CAPABILITIES[role].includes(capability);
}

export function isPlatformRole(role: MembershipRole | null | undefined): boolean {
  return role === "super_admin" || role === "platform_staff";
}

export function landingPathFor(role: MembershipRole): string {
  switch (role) {
    case "super_admin":
    case "platform_staff":
      return "/platform";
    case "staff":
      return "/shared/calendar";
    case "lecturer":
      return "/lecturer";
    case "student":
      return "/student";
    default:
      return "/institution";
  }
}
