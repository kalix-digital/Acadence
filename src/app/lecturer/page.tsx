import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BellRing, CalendarDays, CalendarRange, Clock, FileText } from "lucide-react";
import { NoticeList } from "@/components/notices/notice-list";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { requireCapability } from "@/lib/auth/require";
import { noticesForEntries } from "@/lib/notices/data";
import { lecturerPublishedEntries, timetableLookups } from "@/lib/timetables/data";
import { formatSlot, weekdayLabel } from "@/lib/timetables/constants";

export const metadata: Metadata = { title: "Lecturer dashboard" };
export const dynamic = "force-dynamic";

const QUICK_LINKS = [
  {
    href: "/lecturer/timetable",
    title: "My timetable",
    description: "Your published classes, notices and change requests.",
    icon: CalendarDays,
  },
  {
    href: "/lecturer/workload",
    title: "My workload",
    description: "Contact hours and the limit that applies to you.",
    icon: Clock,
  },
  {
    href: "/shared/calendar",
    title: "Academic calendar",
    description: "Teaching weeks, holidays and the examination window.",
    icon: FileText,
  },
];

export default async function LecturerDashboardPage() {
  const context = await requireCapability("view_own_workload");
  const institutionId = context.membership.institutionId;

  if (!institutionId) {
    return <p className="text-sm text-muted-foreground">No active institution is selected.</p>;
  }

  const lookups = await timetableLookups(institutionId);
  const semester = lookups.semesters[0] ?? null;
  const result = semester
    ? await lecturerPublishedEntries(institutionId, context.user.id, semester.id)
    : { lecturerId: null, entries: [] };
  const notices = semester
    ? await noticesForEntries(
        institutionId,
        result.entries.map((entry) => entry.id),
      )
    : [];

  const week = [...result.entries].sort(
    (a, b) =>
      a.day_of_week - b.day_of_week || a.starts_at.localeCompare(b.starts_at),
  );
  const upcoming = notices
    .filter((notice) => new Date(notice.occurrence_date) >= new Date(new Date().toDateString()))
    .slice(0, 5);

  return (
    <div className="space-y-5">
      <div>
        <p className="text-[0.7rem] font-medium uppercase tracking-[0.16em] text-muted-foreground">
          {context.institution?.name}
          {semester ? ` · ${semester.sessionName} · ${semester.name}` : ""}
        </p>
        <h1 className="mt-1 text-2xl font-heading font-semibold tracking-[-0.025em]">
          Welcome, {context.user.name.split(" ")[0]}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Your published classes, notices and workload in one place.
        </p>
      </div>

      {!result.lecturerId && (
        <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
          Your account is not linked to a lecturer record yet. An administrator links the
          record before your classes appear.
        </p>
      )}

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CalendarRange className="size-4 text-primary" /> This week
            </CardTitle>
            <CardDescription>
              {result.entries.length} class{result.entries.length === 1 ? "" : "es"} in the live
              version.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {week.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
                Nothing scheduled for you in this semester&apos;s live version.
              </p>
            ) : (
              <ul className="divide-y divide-border/70">
                {week.map((entry) => (
                  <li
                    key={entry.id}
                    className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm"
                  >
                    <span className="font-medium">{entry.offeringLabel}</span>
                    <span className="text-xs text-muted-foreground">
                      {weekdayLabel(entry.day_of_week)} {formatSlot(entry.starts_at, entry.ends_at)}
                    </span>
                    <span className="ml-auto text-xs text-muted-foreground">{entry.roomName}</span>
                  </li>
                ))}
              </ul>
            )}
            <Link
              href="/lecturer/timetable"
              className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline"
            >
              Open my timetable <ArrowRight className="size-3.5" />
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BellRing className="size-4 text-primary" /> Class notices
            </CardTitle>
            <CardDescription>Posted by you, visible to the class.</CardDescription>
          </CardHeader>
          <CardContent>
            <NoticeList
              notices={upcoming}
              emptyText="No notice posted for these classes yet."
            />
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {QUICK_LINKS.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="group orvia-photo-card p-4"
          >
            <div className="flex items-center gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-secondary text-primary ring-1 ring-primary/12 transition-colors group-hover:bg-gradient-to-br group-hover:from-[#3270FF] group-hover:to-[#1E4FD8] group-hover:text-white">
                <link.icon className="size-4" />
              </span>
              <span className="font-heading text-[0.95rem] font-semibold tracking-tight">
                {link.title}
              </span>
              <ArrowRight className="ml-auto size-4 text-primary opacity-0 transition-opacity group-hover:opacity-100" />
            </div>
            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
              {link.description}
            </p>
          </Link>
        ))}
      </div>
    </div>
  );
}
