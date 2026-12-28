import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ACADEMIC_ENTITIES, type AcademicEntity } from "@/lib/academics/constants";
import { cn } from "@/lib/utils";

const SECTIONS: { entity: AcademicEntity; label: string }[] = [
  { entity: "campus", label: "Campuses" },
  { entity: "faculty", label: "Faculties" },
  { entity: "department", label: "Departments" },
  { entity: "session", label: "Sessions & semesters" },
  { entity: "programme", label: "Programmes" },
  { entity: "course", label: "Courses & curriculum" },
  { entity: "student", label: "Students" },
  { entity: "lecturer", label: "Lecturers" },
  { entity: "group", label: "Groups" },
  { entity: "offering", label: "Offerings" },
  { entity: "calendarEvent", label: "Calendar" },
];

export function AcademicsBackLink() {
  return (
    <Link
      href="/institution/academics"
      className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:text-primary"
    >
      <ArrowLeft className="size-3.5" /> Academic administration
    </Link>
  );
}

export function AcademicsNav({ current }: { current: AcademicEntity }) {
  return (
    <nav className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-border/70 bg-card/70 p-2 backdrop-blur">
      {SECTIONS.map((section) => {
        const active = section.entity === current;
        return (
          <Link
            key={section.entity}
            href={ACADEMIC_ENTITIES[section.entity].path}
            className={cn(
              "rounded-xl px-3 py-1.5 text-xs font-semibold transition-all",
              active
                ? "bg-gradient-to-br from-[#3270FF] to-[#1E4FD8] text-white shadow-[0_8px_18px_-10px_rgba(47,107,255,0.85)]"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            {section.label}
          </Link>
        );
      })}
    </nav>
  );
}
