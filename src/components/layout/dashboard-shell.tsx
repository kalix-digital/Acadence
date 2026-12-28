import type { ReactNode } from "react";
import { IconRail } from "@/components/layout/icon-rail";
import { SidebarNav } from "@/components/layout/app-sidebar";
import { PageCover } from "@/components/layout/page-cover";
import { Topbar } from "@/components/layout/topbar";
import { TooltipProvider } from "@/components/ui/tooltip";
import type { Capability } from "@/lib/auth/capabilities";
import type { MembershipRole } from "@/types/database";

export type ShellIdentity = {
  user: { name: string; email: string | null };
  institutionName: string;
  roleLabel: string;
  role?: MembershipRole;
  capabilities: Capability[];
  /** Which navigation tree to render. */
  variant?: "institution" | "platform";
  homeHref?: string;
  /** Institutions the user can switch between (Phase 3, OQ-004). */
  institutions?: { id: string; name: string }[];
  activeInstitutionId?: string | null;
};

export function DashboardShell({
  children,
  identity,
}: {
  children: ReactNode;
  identity: ShellIdentity;
}) {
  const variant = identity.variant ?? "institution";

  return (
    <TooltipProvider delayDuration={150}>
      <div className="flex min-h-svh bg-background">
        <IconRail identity={identity} />
        <aside className="hidden w-[268px] shrink-0 border-r border-sidebar-border bg-gradient-to-b from-[#0A1630] to-[#0D1D3D] lg:block">
          <div className="sticky top-0 h-svh">
            <SidebarNav
              capabilities={identity.capabilities}
              roleLabel={identity.roleLabel}
              role={identity.role}
              variant={variant}
            />
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <Topbar identity={identity} />
          <main className="dashboard-surface flex-1 px-4 py-5 sm:px-5 lg:px-8 lg:py-7">
            <div className="mx-auto w-full max-w-[1500px]">
              <PageCover />
              {children}
            </div>
          </main>
        </div>
      </div>
    </TooltipProvider>
  );
}
