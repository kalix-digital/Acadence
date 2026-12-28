export type CoverSpec = {
  image: string;
  title: string;
  description: string;
};

export type CoverMatch = CoverSpec & {
  /** Exact path or a regular expression for dynamic routes. */
  path?: string;
  pattern?: RegExp;
};

export const COVER_IMAGES = {
  heroCampus: "/images/orvia/hero-campus.jpg",
  campusHall: "/images/orvia/campus-hall.jpg",
  studentsCollab: "/images/orvia/students-collab.jpg",
  lectureHall: "/images/orvia/lecture-hall.jpg",
  studyLibrary: "/images/orvia/study-library.jpg",
  lecturerTeaching: "/images/orvia/lecturer-teaching.jpg",
  campusQuad: "/images/orvia/campus-quad.jpg",
  registrationDesk: "/images/orvia/registration-desk.jpg",
  emptyClassroom: "/images/orvia/empty-classroom.jpg",
  portraitStudent: "/images/orvia/portrait-student.jpg",
  campusGate: "/images/orvia/campus-gate.jpg",
  tutorSession: "/images/orvia/tutor-session.jpg",
} as const;

export type CoverImageKey = keyof typeof COVER_IMAGES;

const SECTION_DEFAULTS: Record<string, { image: string; label: string }> = {
  "/institution/academics": { image: COVER_IMAGES.studyLibrary, label: "Academic administration" },
  "/institution/facilities": { image: COVER_IMAGES.emptyClassroom, label: "Classrooms & facilities" },
  "/institution/timetables": { image: COVER_IMAGES.lectureHall, label: "Timetables" },
  "/institution": { image: COVER_IMAGES.campusQuad, label: "Institution workspace" },
  "/platform": { image: COVER_IMAGES.campusQuad, label: "Platform administration" },
  "/lecturer": { image: COVER_IMAGES.lecturerTeaching, label: "Lecturer portal" },
  "/student": { image: COVER_IMAGES.studentsCollab, label: "Student portal" },
  "/shared": { image: COVER_IMAGES.campusQuad, label: "Shared workspace" },
};

export const COVER_MATCHES: CoverMatch[] = [
  // Institution overview
  {
    path: "/institution",
    image: COVER_IMAGES.campusQuad,
    title: "Your campus, at a glance",
    description: "Live scheduling signals, room use and academic activity in one calm overview.",
  },
  {
    path: "/institution/settings",
    image: COVER_IMAGES.campusGate,
    title: "A workspace that fits your institution",
    description: "Branding, academic defaults and access rules for your whole campus.",
  },
  {
    path: "/institution/members",
    image: COVER_IMAGES.studentsCollab,
    title: "The right people, the right access",
    description: "Invite colleagues, confirm roles and keep every membership under control.",
  },
  {
    path: "/institution/claims",
    image: COVER_IMAGES.studentsCollab,
    title: "Verify every claim with confidence",
    description: "Match staff and student sign-ups to the records your institution already holds.",
  },

  // Academics
  {
    path: "/institution/academics",
    image: COVER_IMAGES.studyLibrary,
    title: "The structure behind every course",
    description: "Campuses, faculties, programmes and people, connected in one academic model.",
  },
  {
    path: "/institution/academics/campuses",
    image: COVER_IMAGES.campusHall,
    title: "Every campus, connected",
    description: "Give each site a clear identity, address and place in the academic structure.",
  },
  {
    path: "/institution/academics/faculties",
    image: COVER_IMAGES.campusHall,
    title: "Faculties that shape the institution",
    description: "Organise academic leadership, departments and disciplines with clean boundaries.",
  },
  {
    path: "/institution/academics/departments",
    image: COVER_IMAGES.studyLibrary,
    title: "Departments working as one",
    description: "Connect every department to its faculty, campus and programme portfolio.",
  },
  {
    path: "/institution/academics/sessions",
    image: COVER_IMAGES.campusQuad,
    title: "Plan the academic year with clarity",
    description: "Set sessions, semesters and teaching windows before the timetable takes shape.",
  },
  {
    path: "/institution/academics/programmes",
    image: COVER_IMAGES.studyLibrary,
    title: "Programmes ready for every cohort",
    description: "Define degrees, levels and durations, then link the courses they require.",
  },
  {
    path: "/institution/academics/courses",
    image: COVER_IMAGES.studyLibrary,
    title: "A curriculum that stays in step",
    description: "One shared course catalogue, linked to programmes without duplication.",
  },
  {
    path: "/institution/academics/offerings",
    image: COVER_IMAGES.lectureHall,
    title: "Every course, every semester, in place",
    description: "Assign coordinators, lecturers and student groups to each offering.",
  },
  {
    path: "/institution/academics/students",
    image: COVER_IMAGES.studentsCollab,
    title: "Every student counted and connected",
    description: "Build the roster, import records and link each student to their account.",
  },
  {
    path: "/institution/academics/lecturers",
    image: COVER_IMAGES.lecturerTeaching,
    title: "The people behind the teaching",
    description: "Keep staff numbers, departments and contact details accurate from day one.",
  },
  {
    path: "/institution/academics/groups",
    image: COVER_IMAGES.tutorSession,
    title: "Cohorts that learn together",
    description: "Create flexible student groups and membership for every programme and level.",
  },
  {
    path: "/institution/academics/calendar",
    image: COVER_IMAGES.campusQuad,
    title: "The rhythm of the academic year",
    description: "Publish holidays, deadlines, examinations and the teaching weeks around them.",
  },
  {
    path: "/institution/academics/programme-requests",
    image: COVER_IMAGES.studyLibrary,
    title: "New programmes, reviewed fairly",
    description: "Review student requests, choose a department and add approved programmes.",
  },

  // Facilities
  {
    path: "/institution/facilities",
    image: COVER_IMAGES.emptyClassroom,
    title: "Spaces ready for every class",
    description: "Buildings, rooms, equipment and bookings that fit together without clashes.",
  },
  {
    path: "/institution/facilities/buildings",
    image: COVER_IMAGES.campusHall,
    title: "Buildings that anchor campus life",
    description: "Organise every teaching space by campus, block and building code.",
  },
  {
    path: "/institution/facilities/rooms",
    image: COVER_IMAGES.emptyClassroom,
    title: "The right room for every session",
    description: "Track classrooms, halls, labs and studios with seats and equipment.",
  },
  {
    path: "/institution/facilities/features",
    image: COVER_IMAGES.lectureHall,
    title: "Equipment you can count on",
    description: "Keep a shared catalogue of projectors, benches and room facilities.",
  },
  {
    path: "/institution/facilities/availability",
    image: COVER_IMAGES.emptyClassroom,
    title: "Open windows, clear schedules",
    description: "Define when each room can be booked so every slot is valid.",
  },
  {
    path: "/institution/facilities/bookings",
    image: COVER_IMAGES.lectureHall,
    title: "Bookings without double-booking",
    description: "Reserve rooms with instant checks on capacity, window and overlap.",
  },
  {
    path: "/institution/facilities/utilisation",
    image: COVER_IMAGES.lectureHall,
    title: "See how every room performs",
    description: "Compare booked hours with available hours across the semester.",
  },

  // Timetables
  {
    path: "/institution/timetables",
    image: COVER_IMAGES.lectureHall,
    title: "Timetables, from draft to live",
    description: "Build drafts, publish immutable versions and keep every change in history.",
  },
  {
    path: "/institution/timetables/views",
    image: COVER_IMAGES.lectureHall,
    title: "One live timetable, many views",
    description: "Read the same published version by department, lecturer, group or room.",
  },
  {
    path: "/institution/timetables/versions",
    image: COVER_IMAGES.studyLibrary,
    title: "Every published version, kept safe",
    description: "Compare snapshots and restore the exact semester that went live.",
  },
  {
    path: "/institution/timetables/availability",
    image: COVER_IMAGES.lecturerTeaching,
    title: "Windows that work for every lecturer",
    description: "Record weekly availability so the scheduler never places a class outside it.",
  },
  {
    path: "/institution/timetables/requests",
    image: COVER_IMAGES.lecturerTeaching,
    title: "Changes reviewed, conflicts caught",
    description: "Approve lecturer change requests with the same checks as a full publication.",
  },
  {
    path: "/institution/timetables/generate",
    image: COVER_IMAGES.heroCampus,
    title: "Let the scheduler build the draft",
    description: "Turn offerings, rooms and availability into a conflict-free starting point.",
  },
  {
    path: "/institution/workloads",
    image: COVER_IMAGES.lecturerTeaching,
    title: "Balanced teaching, measured fairly",
    description: "Review contact hours, add non-teaching load and submit workload for approval.",
  },
  {
    pattern: /^\/institution\/timetables\/generate\/[^/]+$/,
    image: COVER_IMAGES.heroCampus,
    title: "Watch the timetable take shape",
    description: "Follow generation progress, unplaced offerings and the resulting draft.",
  },
  {
    pattern: /^\/institution\/timetables\/drafts\/[^/]+$/,
    image: COVER_IMAGES.lectureHall,
    title: "Shape the week before it goes live",
    description: "Edit entries, resolve conflicts and publish a clean version for the semester.",
  },
  {
    pattern: /^\/institution\/timetables\/versions\/[^/]+$/,
    image: COVER_IMAGES.lectureHall,
    title: "A fixed snapshot of the semester",
    description: "Inspect the published entries and the conflict report stored with this version.",
  },

  // Lecturer portal
  {
    path: "/lecturer",
    image: COVER_IMAGES.lecturerTeaching,
    title: "Your teaching day, clearly laid out",
    description: "Classes, notices and workload in a workspace built for the week ahead.",
  },
  {
    path: "/lecturer/timetable",
    image: COVER_IMAGES.lectureHall,
    title: "Your classes and changes in one view",
    description: "Read your live timetable, post notices and request a change in a few clicks.",
  },
  {
    path: "/lecturer/workload",
    image: COVER_IMAGES.lecturerTeaching,
    title: "Know your hours, own your week",
    description: "See how your contact and non-teaching hours compare with the weekly limit.",
  },

  // Student portal
  {
    path: "/student",
    image: COVER_IMAGES.studentsCollab,
    title: "Everything for your academic day",
    description: "Lecture notices and your personal timetable, together in one simple home.",
  },
  {
    path: "/student/timetable",
    image: COVER_IMAGES.lectureHall,
    title: "Your week, published and clear",
    description: "See every class, room and lecturer from the live published timetable.",
  },
  {
    path: "/student/profile",
    image: COVER_IMAGES.portraitStudent,
    title: "Your record, your programme",
    description: "Check your student details and request a programme that is missing.",
  },

  // Shared
  {
    path: "/shared/calendar",
    image: COVER_IMAGES.campusQuad,
    title: "Dates that keep the semester moving",
    description: "Teaching weeks, holidays, deadlines and a personal calendar feed.",
  },

  // Platform
  {
    path: "/platform",
    image: COVER_IMAGES.campusQuad,
    title: "The whole platform at a glance",
    description: "Institutions, members and sign-up activity across Orvia in one place.",
  },
  {
    path: "/platform/institutions",
    image: COVER_IMAGES.campusGate,
    title: "Every institution, accounted for",
    description: "Provision tenants, control their status and open each workspace.",
  },
  {
    path: "/platform/institutions/new",
    image: COVER_IMAGES.registrationDesk,
    title: "A clean start for a new institution",
    description: "Set up the tenant profile, then invite its first administrator.",
  },
  {
    path: "/platform/signups",
    image: COVER_IMAGES.studentsCollab,
    title: "Applications reviewed with care",
    description: "Approve institutions and roster claims from one review queue.",
  },
  {
    pattern: /^\/platform\/institutions\/[^/]+$/,
    image: COVER_IMAGES.campusHall,
    title: "One institution, every detail",
    description: "Manage status, profile, setup policy, administrators and invitations.",
  },
];

const COVER_SPECS: Record<string, CoverSpec> = Object.fromEntries(
  COVER_MATCHES.filter((match) => match.path).map((match) => [
    match.path as string,
    { image: match.image, title: match.title, description: match.description },
  ]),
);

export function coverForPath(pathname: string): CoverSpec | null {
  const exact = COVER_SPECS[pathname];
  if (exact) return exact;

  const dynamic = COVER_MATCHES.find((match) => match.pattern?.test(pathname));
  if (dynamic) {
    return { image: dynamic.image, title: dynamic.title, description: dynamic.description };
  }

  const section = Object.keys(SECTION_DEFAULTS)
    .sort((a, b) => b.length - a.length)
    .find((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));

  if (!section) return null;

  const fallback = SECTION_DEFAULTS[section];
  return {
    image: fallback.image,
    title: "One connected academic workspace",
    description: `${fallback.label} for your institution, in one clear place.`,
  };
}

export function sectionLabelForPath(pathname: string): string {
  if (pathname === "/platform" || pathname.startsWith("/platform/")) return "Platform administration";
  if (pathname === "/institution" || pathname.startsWith("/institution/academics")) return "Institution workspace";
  if (pathname.startsWith("/institution")) return "Institution workspace";
  if (pathname.startsWith("/lecturer")) return "Lecturer portal";
  if (pathname.startsWith("/student")) return "Student portal";
  if (pathname.startsWith("/shared")) return "Shared workspace";
  return "Orvia workspace";
}

export function breadcrumbForPath(pathname: string): { href: string; label: string }[] {
  if (pathname === "/institution") return [{ href: "/institution", label: "Overview" }];
  if (pathname === "/platform") return [{ href: "/platform", label: "Overview" }];
  if (pathname === "/lecturer") return [{ href: "/lecturer", label: "Overview" }];
  if (pathname === "/student") return [{ href: "/student", label: "Overview" }];

  const crumbs: { href: string; label: string }[] = [];
  const segments = pathname.split("/").filter(Boolean);
  // Ignore record identifiers for dynamic detail pages (e.g. draft or run IDs).
  const readableSegments =
    pathname.startsWith("/institution/timetables/drafts/") ||
    pathname.startsWith("/institution/timetables/versions/") ||
    pathname.startsWith("/institution/timetables/generate/") ||
    pathname.startsWith("/platform/institutions/")
      ? segments.slice(0, -1)
      : segments;

  let href = "";
  readableSegments.forEach((segment, index) => {
    href += `/${segment}`;
    if (index === 0 && segment === "institution") {
      crumbs.push({ href: "/institution", label: "Institution" });
      return;
    }
    if (index === 0 && segment === "platform") {
      crumbs.push({ href: "/platform", label: "Platform" });
      return;
    }
    if (index === 0 && segment === "lecturer") {
      crumbs.push({ href: "/lecturer", label: "Lecturer" });
      return;
    }
    if (index === 0 && segment === "student") {
      crumbs.push({ href: "/student", label: "Student" });
      return;
    }
    if (index === 0 && segment === "shared") {
      crumbs.push({ href: "/shared/calendar", label: "Shared" });
      return;
    }
    const label = segment
      .split("-")
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ");
    crumbs.push({ href, label });
  });
  return crumbs;
}
