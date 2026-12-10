import {
  BarChart3,
  BookOpenCheck,
  Building2,
  CalendarDays,
  CalendarRange,
  ClipboardList,
  CreditCard,
  GraduationCap,
  LayoutDashboard,
  Library,
  Scale,
  ScrollText,
  Settings,
  Sparkles,
  UserRound,
  UserRoundCheck,
  Users,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import type { Capability } from "@/lib/auth/capabilities";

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
      {
        label: "Analytics",
        href: "#",
        icon: BarChart3,
        capability: "view_analytics",
        phase: 15,
      },
      {
        label: "Reports",
        href: "#",
        icon: ClipboardList,
        capability: "view_analytics",
        phase: 15,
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
        href: "#",
        icon: Sparkles,
        capability: "manage_timetables",
        phase: 8,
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
        href: "/institution/academics/calendar",
        icon: CalendarDays,
        capability: "manage_academics",
      },
      {
        label: "Attendance",
        href: "#",
        icon: BookOpenCheck,
        capability: "manage_academics",
        phase: 12,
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
      {
        label: "Plans & subscriptions",
        href: "#",
        icon: CreditCard,
        phase: 16,
      },
    ],
  },
  {
    id: "governance",
    label: "Governance",
    items: [
      {
        label: "Audit log",
        href: "#",
        icon: ScrollText,
        phase: 18,
      },
    ],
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
    label: "Analytics",
    icon: BarChart3,
    href: "#",
    capability: "view_analytics",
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

export function sectionsFor(variant: "institution" | "platform") {
  return variant === "platform" ? platformNavigation : navigation;
}

export function railItemsFor(variant: "institution" | "platform") {
  return variant === "platform" ? platformIconRailItems : iconRailItems;
}
