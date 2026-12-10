import type { ReactNode } from "react";
import { SetupModeProvider } from "@/components/setup/setup-mode";
import { requireMember } from "@/lib/auth/require";

// The self-service flag decides which setup controls render, so never prerender.
export const dynamic = "force-dynamic";

export default async function FacilitiesLayout({
  children,
}: {
  children: ReactNode;
}) {
  const context = await requireMember();
  const canConfigure = context.isPlatform || context.selfServiceSetup;

  return (
    <SetupModeProvider canConfigure={canConfigure}>{children}</SetupModeProvider>
  );
}
