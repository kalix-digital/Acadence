import type { Metadata } from "next";
import { redirect } from "next/navigation";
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

  return (
    <div className="space-y-5">
      <div>
        <p className="text-[0.7rem] font-medium uppercase tracking-[0.16em] text-muted-foreground">
          {context.institution?.name}
        </p>
        <h1 className="mt-1 text-2xl font-heading font-semibold tracking-[-0.025em]">Your profile</h1>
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
        <CardHeader>
          <CardTitle>Student record</CardTitle>
          <CardDescription>
            {student
              ? "Your record is linked to your account."
              : "No student record is linked yet. Contact your institution."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          {student && (
            <>
              <p>
                <span className="text-muted-foreground">Matric number: </span>
                {student.matric_number}
              </p>
              <p>
                <span className="text-muted-foreground">Name: </span>
                {student.first_name} {student.last_name}
              </p>
              <p>
                <span className="text-muted-foreground">Level: </span>
                {student.level}
              </p>
              <p>
                <span className="text-muted-foreground">Programme: </span>
                {student.programme_id ? "Assigned" : "Not assigned yet"}
              </p>
            </>
          )}
        </CardContent>
      </Card>

      {student && !student.programme_id && (
        <Card>
          <CardHeader>
            <CardTitle>Request your programme</CardTitle>
            <CardDescription>
              Your programme is not on the list yet. Enter its title or code and an admin
              will review it. Once approved it will appear for everyone.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form action={requestProgrammeAction} className="flex flex-col gap-3 sm:flex-row">
              <input type="hidden" name="institutionId" value={institutionId} />
              <input type="hidden" name="studentId" value={student.id} />
              <Input
                name="title"
                placeholder="e.g. Computer Science or BSC-CS"
                required
                className="h-10 rounded-xl"
              />
              <Button type="submit" className="h-10 rounded-xl">
                Send request
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {programmeRequests.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Your programme requests</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2 text-sm">
              {programmeRequests.map((request) => (
                <li key={request.id} className="flex items-center justify-between gap-2">
                  <span>{request.title}</span>
                  <span className="text-xs text-muted-foreground capitalize">
                    {request.status}
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
