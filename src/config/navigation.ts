import {
  Building2,
  CalendarDays,
  CalendarRange,
  ClipboardList,
  GraduationCap,
  LayoutDashboard,
  Library,
  Scale,
  Settings,
  Sparkles,
  UserRound,
  UserRoundCheck,
  Users,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import type { Capability } from "@/lib/auth/capabilities";
import type { MembershipRole } from "@/types/database";

export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Capability required to see the entry; omitted means everyone. */
  capability?: Capability;
  /** Modules scheduled for a later implementation phase. */
  phase?: number;
};

export type NavSection = {
  id: string;
  label: string;
  items: NavItem[];
};

export const navigation: NavSection[] = [
  {
    id: "workspace",
    label: "Workspace",
    items: [
      {
        label: "Dashboard",
        href: "/institution",
        icon: LayoutDashboard,
        capability: "view_institution_dashboard",
      },
    ],
  },
  {
    id: "academic",
    label: "Academic",
    items: [
      {
        label: "Academic Administration",
        href: "/institution/academics",
        icon: Library,
        capability: "manage_academics",
      },
      {
        label: "Timetable Management",
        href: "/institution/timetables",
        icon: CalendarRange,
        capability: "manage_timetables",
      },
      {
        label: "Scheduling Engine",
        href: "/institution/timetables/generate",
        icon: Sparkles,
        capability: "manage_timetables",
      },
      {
        label: "Lecturer Workload",
        href: "/institution/workloads",
        icon: Scale,
        capability: "manage_workload",
      },
      {
        label: "Classrooms & Facilities",
        href: "/institution/facilities",
        icon: Building2,
        capability: "manage_facilities",
      },
      {
        label: "Academic Calendar",
        href: "/shared/calendar",
        icon: CalendarDays,
        capability: "view_calendar",
      },
    ],
  },
  {
    id: "people",
    label: "People",
    items: [
      {
        label: "Members & Roles",
        href: "/institution/members",
        icon: Users,
        capability: "manage_members",
      },
      {
        label: "Sign-up claims",
        href: "/institution/claims",
        icon: UserRoundCheck,
        capability: "manage_signups",
      },
      {
        label: "Students",
        href: "/institution/academics/students",
        icon: GraduationCap,
        capability: "manage_academics",
      },
      {
        label: "Lecturers",
        href: "/institution/academics/lecturers",
        icon: UserRound,
        capability: "manage_academics",
      },
      {
        label: "Student groups",
        href: "/institution/academics/groups",
        icon: UsersRound,
        capability: "manage_academics",
      },
      {
        label: "Course offerings",
        href: "/institution/academics/offerings",
        icon: ClipboardList,
        capability: "manage_academics",
      },
    ],
  },
  {
    id: "administration",
    label: "Administration",
    items: [
      {
        label: "Institution Settings",
        href: "/institution/settings",
        icon: Settings,
        capability: "manage_institution",
      },
    ],
  },
];

export const platformNavigation: NavSection[] = [
  {
    id: "platform",
    label: "Platform",
    items: [
      {
        label: "Overview",
        href: "/platform",
        icon: LayoutDashboard,
      },
      {
        label: "Institutions",
        href: "/platform/institutions",
        icon: Building2,
      },
      {
        label: "Sign-up requests",
        href: "/platform/signups",
        icon: UserRoundCheck,
        capability: "manage_signups",
      },
    ],
  },
];

export const studentNavigation: NavSection[] = [
  {
    id: "student",
    label: "Student",
    items: [
      {
        label: "Dashboard",
        href: "/student",
        icon: LayoutDashboard,
      },
      {
        label: "My timetable",
        href: "/student/timetable",
        icon: CalendarRange,
        capability: "view_own_timetable",
      },
      {
        label: "Academic calendar",
        href: "/shared/calendar",
        icon: CalendarDays,
        capability: "view_calendar",
      },
      {
        label: "Profile",
        href: "/student/profile",
        icon: UserRound,
      },
    ],
  },
];

export const lecturerNavigation: NavSection[] = [
  {
    id: "lecturer",
    label: "Lecturer",
    items: [
      {
        label: "Dashboard",
        href: "/lecturer",
        icon: LayoutDashboard,
      },
      {
        label: "My timetable",
        href: "/lecturer/timetable",
        icon: CalendarRange,
        capability: "view_own_timetable",
      },
      {
        label: "My workload",
        href: "/lecturer/workload",
        icon: Scale,
        capability: "view_own_workload",
      },
      {
        label: "Academic calendar",
        href: "/shared/calendar",
        icon: CalendarDays,
        capability: "view_calendar",
      },
    ],
  },
];

export const staffNavigation: NavSection[] = [
  {
    id: "staff",
    label: "Staff",
    items: [
      {
        label: "Academic calendar",
        href: "/shared/calendar",
        icon: CalendarDays,
        capability: "view_calendar",
      },
    ],
  },
];

export const staffIconRailItems: NavItem[] = [
  {
    label: "Academic calendar",
    icon: CalendarDays,
    href: "/shared/calendar",
    capability: "view_calendar",
  },
];

export const iconRailItems: NavItem[] = [
  {
    label: "Dashboard",
    icon: LayoutDashboard,
    href: "/institution",
    capability: "view_institution_dashboard",
  },
  {
    label: "Members & roles",
    icon: Users,
    href: "/institution/members",
    capability: "manage_members",
  },
  {
    label: "Academic administration",
    icon: Library,
    href: "/institution/academics",
    capability: "manage_academics",
  },
  {
    label: "Timetables",
    icon: CalendarRange,
    href: "/institution/timetables",
    capability: "manage_timetables",
  },
  {
    label: "Facilities",
    icon: Building2,
    href: "/institution/facilities",
    capability: "manage_facilities",
  },
  {
    label: "Settings",
    icon: Settings,
    href: "/institution/settings",
    capability: "manage_institution",
  },
];

export const platformIconRailItems: NavItem[] = [
  {
    label: "Platform overview",
    icon: LayoutDashboard,
    href: "/platform",
  },
  {
    label: "Institutions",
    icon: Building2,
    href: "/platform/institutions",
  },
  {
    label: "Sign-up requests",
    icon: UserRoundCheck,
    href: "/platform/signups",
    capability: "manage_signups",
  },
];

export const studentIconRailItems: NavItem[] = [
  {
    label: "Dashboard",
    icon: LayoutDashboard,
    href: "/student",
  },
  {
    label: "My timetable",
    icon: CalendarRange,
    href: "/student/timetable",
    capability: "view_own_timetable",
  },
  {
    label: "Academic calendar",
    icon: CalendarDays,
    href: "/shared/calendar",
    capability: "view_calendar",
  },
  {
    label: "Profile",
    icon: UserRound,
    href: "/student/profile",
  },
];

export const lecturerIconRailItems: NavItem[] = [
  {
    label: "Dashboard",
    icon: LayoutDashboard,
    href: "/lecturer",
  },
  {
    label: "My timetable",
    icon: CalendarRange,
    href: "/lecturer/timetable",
    capability: "view_own_timetable",
  },
  {
    label: "My workload",
    icon: Scale,
    href: "/lecturer/workload",
    capability: "view_own_workload",
  },
  {
    label: "Academic calendar",
    icon: CalendarDays,
    href: "/shared/calendar",
    capability: "view_calendar",
  },
];

export function sectionsFor(
  variant: "institution" | "platform",
  role?: MembershipRole,
) {
  if (variant === "platform") return platformNavigation;
  if (role === "student") return studentNavigation;
  if (role === "lecturer") return lecturerNavigation;
  if (role === "staff") return staffNavigation;
  return navigation;
}

export function railItemsFor(
  variant: "institution" | "platform",
  role?: MembershipRole,
) {
  if (variant === "platform") return platformIconRailItems;
  if (role === "student") return studentIconRailItems;
  if (role === "lecturer") return lecturerIconRailItems;
  if (role === "staff") return staffIconRailItems;
  return iconRailItems;
}
