import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  CalendarCheck2,
  Clock3,
  DoorOpen,
  Gauge,
  ListChecks,
  ShieldCheck,
} from "lucide-react";
import { FacilitiesNav } from "@/components/facilities/shell";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { requireFacilitiesAccess } from "@/lib/facilities/access";
import { facilitiesSummary } from "@/lib/facilities/data";

export const metadata: Metadata = { title: "Classrooms & facilities" };

const SECTIONS = [
  {
    href: "/institution/facilities/buildings",
    title: "Buildings",
    description: "Buildings on each campus, with their code and address.",
    icon: Building2,
  },
  {
    href: "/institution/facilities/rooms",
    title: "Rooms & equipment",
    description: "Classrooms, lecture halls, laboratories and studios, their seats and equipment.",
    icon: DoorOpen,
  },
  {
    href: "/institution/facilities/features",
    title: "Feature catalogue",
    description: "The features and equipment this institution records against rooms.",
    icon: ListChecks,
  },
  {
    href: "/institution/facilities/availability",
    title: "Availability",
    description: "Weekly opening windows per room, per semester. A room cannot be booked outside them.",
    icon: Clock3,
  },
  {
    href: "/institution/facilities/bookings",
    title: "Bookings",
    description: "Ad-hoc room bookings. Two confirmed bookings can never overlap in one room.",
    icon: CalendarCheck2,
  },
  {
    href: "/institution/facilities/utilisation",
    title: "Utilisation",
    description: "Booked hours over available hours per room, for one semester.",
    icon: Gauge,
  },
];

const CONFLICT_GUARDS = [
  {
    title: "Overlap is blocked at the database",
    body: "A confirmed booking occupies a half-open time range. A database exclusion constraint rejects any second confirmed booking that overlaps it, including when two people book at the same moment.",
  },
  {
    title: "Rules are checked before a row is written",
    body: "Capacity, the semester window and the room's availability are checked by a trigger, so a booking that breaks them is refused with the reason rather than silently saved.",
  },
];

export default async function FacilitiesOverviewPage() {
  const context = await requireFacilitiesAccess();
  const institutionId = context.membership.institutionId;

  if (!institutionId) {
    return <p className="text-sm text-muted-foreground">No active institution is selected.</p>;
  }

  const summary = await facilitiesSummary(institutionId);

  const stats = [
    { label: "Buildings", value: summary.buildings },
    { label: "Rooms", value: summary.rooms },
    { label: "Seats", value: summary.seats },
    { label: "Features", value: summary.features },
    { label: "Upcoming bookings", value: summary.upcomingBookings },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-heading font-semibold tracking-[-0.025em]">Classrooms & facilities</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Every room belongs to a building on a campus, and every booking is checked
          against the room&apos;s capacity, its availability window and the bookings
          already in place.
        </p>
      </div>

      <FacilitiesNav current="overview" />

      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-2xl border border-border/70 bg-card p-4 shadow-[0_1px_2px_rgba(10,22,48,0.04),0_16px_40px_-36px_rgba(10,22,48,0.35)]">
            <p className="text-xs text-muted-foreground">{stat.label}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{stat.value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {SECTIONS.map((section) => {
          const Icon = section.icon;
          return (
            <Link
              key={section.href}
              href={section.href}
              className="group orvia-photo-card flex flex-col p-4"
            >
              <div className="flex items-center gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-secondary text-primary ring-1 ring-primary/12 transition-colors group-hover:bg-gradient-to-br group-hover:from-[#3270FF] group-hover:to-[#1E4FD8] group-hover:text-white">
                  <Icon className="size-4" />
                </span>
                <span className="font-heading text-[0.95rem] font-semibold tracking-tight">
                  {section.title}
                </span>
                <ArrowRight className="ml-auto size-4 text-primary opacity-0 transition-opacity group-hover:opacity-100" />
              </div>
              <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                {section.description}
              </p>
            </Link>
          );
        })}
      </div>

      <Card>
        <CardHeader className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-secondary text-primary ring-1 ring-primary/15">
            <ShieldCheck className="size-5" />
          </span>
          <div>
            <CardTitle>How conflicts are prevented</CardTitle>
            <CardDescription>
              The database, not the screen, is the source of truth.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2">
          {CONFLICT_GUARDS.map((guard) => (
            <div
              key={guard.title}
              className="rounded-2xl border border-border/70 bg-muted/40 p-4"
            >
              <p className="flex items-start gap-2 text-sm font-semibold text-foreground">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" />
                {guard.title}
              </p>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                {guard.body}
              </p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
