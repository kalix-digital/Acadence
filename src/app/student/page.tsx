import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BellRing, CalendarDays } from "lucide-react";
import { NoticeList } from "@/components/notices/notice-list";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { requireMember } from "@/lib/auth/require";
import { studentNotices } from "@/lib/notices/data";
import { timetableLookups } from "@/lib/timetables/data";

export const metadata: Metadata = { title: "Student dashboard" };
export const dynamic = "force-dynamic";

export default async function StudentDashboardPage() {
  const context = await requireMember();
  const institutionId = context.membership.institutionId;

  if (!institutionId) {
    return <p className="text-sm text-muted-foreground">No active institution is selected.</p>;
  }

  const [notices, lookups] = await Promise.all([
    studentNotices(institutionId, context.user.id),
    timetableLookups(institutionId),
  ]);

  const upcoming = notices.filter(
    (notice) => new Date(notice.occurrence_date) >= new Date(new Date().toDateString()),
  );

  return (
    <div className="space-y-5">
      <div>
        <p className="text-[0.7rem] font-medium uppercase tracking-[0.16em] text-muted-foreground">
          {context.institution?.name}
        </p>
        <h1 className="mt-1 text-2xl font-heading font-semibold tracking-[-0.025em]">
          Welcome, {context.user.name.split(" ")[0]}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Lecture notices from your lecturers show here as soon as they are posted.
        </p>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BellRing className="size-4 text-primary" /> Lecture notices
            </CardTitle>
            <CardDescription>
              A cancellation is separate from the published timetable, so the version you see
              stays as published.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <NoticeList
              notices={upcoming}
              emptyText="No lecturer has posted a notice for your classes yet."
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CalendarDays className="size-4 text-primary" /> Your timetable
            </CardTitle>
            <CardDescription>
              {lookups.semesters.length > 0
                ? `${lookups.semesters[0].sessionName} · ${lookups.semesters[0].name}`
                : "No semester is open yet."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              href="/student/timetable"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline"
            >
              <CalendarDays className="size-4" /> Open my timetable
              <ArrowRight className="size-3.5" />
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
