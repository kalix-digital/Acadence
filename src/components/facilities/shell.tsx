import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";

const SECTIONS = [
  { href: "/institution/facilities", label: "Overview", key: "overview" },
  { href: "/institution/facilities/buildings", label: "Buildings", key: "building" },
  { href: "/institution/facilities/rooms", label: "Rooms & equipment", key: "room" },
  { href: "/institution/facilities/features", label: "Features", key: "feature" },
  { href: "/institution/facilities/availability", label: "Availability", key: "availability" },
  { href: "/institution/facilities/bookings", label: "Bookings", key: "booking" },
  { href: "/institution/facilities/utilisation", label: "Utilisation", key: "utilisation" },
];

export function FacilitiesBackLink() {
  return (
    <Link
      href="/institution/facilities"
      className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:text-primary"
    >
      <ArrowLeft className="size-3.5" /> Classrooms & facilities
    </Link>
  );
}

export function FacilitiesNav({ current }: { current: string }) {
  return (
    <nav className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-border/70 bg-card/70 p-2 backdrop-blur">
      {SECTIONS.map((section) => {
        const active = section.key === current;
        return (
          <Link
            key={section.key}
            href={section.href}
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
