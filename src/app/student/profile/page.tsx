import type { Metadata } from "next";
import {
  GraduationCap,
  IdCard,
  Layers,
  MessageSquareText,
  Send,
  UserRound,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requireMember } from "@/lib/auth/require";
import { requestProgrammeAction } from "./actions";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ProgrammeRequestRow, StudentRow } from "@/types/database";

export const metadata: Metadata = { title: "Profile" };
export const dynamic = "force-dynamic";

export default async function StudentProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ submitted?: string; error?: string }>;
}) {
  const context = await requireMember();
  const institutionId = context.membership.institutionId;
  const params = await searchParams;
  if (!institutionId) {
    return <p className="text-sm text-muted-foreground">No active institution is selected.</p>;
  }

  const admin = createAdminClient();
  const { data: studentRows } = await admin
    .from("students")
    .select("*")
    .eq("institution_id", institutionId)
    .eq("user_id", context.user.id)
    .is("archived_at", null)
    .limit(1);
  const student = ((studentRows ?? []) as StudentRow[])[0] ?? null;

  const { data: requests } = await admin
    .from("programme_requests")
    .select("*")
    .eq("institution_id", institutionId)
    .eq("user_id", context.user.id)
    .order("created_at", { ascending: false });
  const programmeRequests = (requests ?? []) as ProgrammeRequestRow[];

  const recordFields = student
    ? [
        { label: "Matric number", value: student.matric_number, mono: true, icon: IdCard },
        {
          label: "Name",
          value: `${student.first_name} ${student.last_name}`,
          mono: false,
          icon: UserRound,
        },
        { label: "Level", value: String(student.level), mono: false, icon: Layers },
        {
          label: "Programme",
          value: student.programme_id ? "Assigned" : "Not assigned yet",
          mono: false,
          icon: GraduationCap,
        },
      ]
    : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[0.7rem] font-medium uppercase tracking-[0.16em] text-muted-foreground">
            {context.institution?.name}
          </p>
          <h1 className="mt-1 text-2xl font-heading font-semibold tracking-[-0.025em]">Your profile</h1>
        </div>
        {student && (
          <Badge variant="secondary" className="gap-1.5 font-mono text-[0.68rem]">
            <IdCard className="size-3.5" />
            {student.matric_number}
          </Badge>
        )}
      </div>

      {params.submitted && (
        <p className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
          Programme request sent. An admin will review it.
        </p>
      )}
      {params.error && (
        <p className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {params.error}
        </p>
      )}

      <Card>
        <CardHeader className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[#3270FF] to-[#1E4FD8] text-white shadow-[0_10px_22px_-12px_rgba(36,89,224,0.8)]">
            <UserRound className="size-5" />
          </span>
          <div>
            <CardTitle>Student record</CardTitle>
            <CardDescription>
              {student
                ? "Your record is linked to your account."
                : "Contact your institution to link your student record."}
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          {student ? (
            <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {recordFields.map((field) => {
                const Icon = field.icon;
                return (
                  <div
                    key={field.label}
                    className="rounded-2xl border border-border/70 bg-muted/40 p-4"
                  >
                    <dt className="flex items-center gap-1.5 text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                      <Icon className="size-3.5 text-primary" />
                      {field.label}
                    </dt>
                    <dd
                      className={
                        field.mono
                          ? "mt-2 truncate font-mono text-sm font-semibold text-foreground"
                          : "mt-2 text-[0.95rem] font-semibold text-foreground"
                      }
                    >
                      {field.value}
                    </dd>
                  </div>
                );
              })}
            </dl>
          ) : (
            <p className="rounded-2xl border border-dashed border-border bg-muted/30 px-4 py-8 text-center text-sm text-muted-foreground">
              No student record is linked yet. Contact your institution.
            </p>
          )}
        </CardContent>
      </Card>

      {student && !student.programme_id && (
        <Card>
          <CardHeader className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-secondary text-primary ring-1 ring-primary/15">
              <GraduationCap className="size-5" />
            </span>
            <div>
              <CardTitle>Request your programme</CardTitle>
              <CardDescription>
                Your programme is not on the list yet. Enter its title or code and an admin
                will review it. Once approved it will appear for everyone.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <form action={requestProgrammeAction} className="flex flex-col gap-3 sm:flex-row">
              <input type="hidden" name="institutionId" value={institutionId} />
              <input type="hidden" name="studentId" value={student.id} />
              <Input
                name="title"
                placeholder="e.g. Computer Science or BSC-CS"
                required
                className="h-11 rounded-xl"
              />
              <Button type="submit" className="h-11 rounded-xl orvia-btn-primary">
                <Send /> Send request
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {programmeRequests.length > 0 && (
        <Card>
          <CardHeader className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-secondary text-primary ring-1 ring-primary/15">
              <MessageSquareText className="size-5" />
            </span>
            <div>
              <CardTitle>Your programme requests</CardTitle>
              <CardDescription>Requests you have sent to your institution.</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <ul className="divide-y divide-border/60">
              {programmeRequests.map((request) => (
                <li
                  key={request.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm first:pt-0 last:pb-0"
                >
                  <span className="font-medium">{request.title}</span>
                  <Badge
                    variant="secondary"
                    className="text-[0.62rem] capitalize"
                  >
                    {request.status}
                  </Badge>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
