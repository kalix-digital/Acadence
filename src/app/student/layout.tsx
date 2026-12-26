import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { landingPathFor, ROLE_LABELS } from "@/lib/auth/capabilities";
import { requireMember } from "@/lib/auth/require";

// Session- and membership-bound: never prerender a tenant shell.
export const dynamic = "force-dynamic";

export default async function StudentLayout({
  children,
}: {
  children: ReactNode;
}) {
  const context = await requireMember();

  // Student screens belong to students only; other roles go to their own home.
  if (context.role !== "student") {
    redirect(landingPathFor(context.role));
  }

  const institutions = context.memberships
    .filter((membership) => membership.institutionId)
    .map((membership) => ({
      id: membership.institutionId as string,
      name: membership.institutionName ?? "Institution",
    }))
    .filter(
      (institution, index, all) =>
        all.findIndex((other) => other.id === institution.id) === index,
    );

  return (
    <DashboardShell
      identity={{
        user: { name: context.user.name, email: context.user.email },
        institutionName: context.institution?.name ?? "Institution",
        roleLabel: ROLE_LABELS[context.role],
        role: context.role,
        capabilities: context.capabilities,
        homeHref: "/student",
        institutions,
        activeInstitutionId: context.institution?.id ?? null,
      }}
    >
      {children}
    </DashboardShell>
  );
}
