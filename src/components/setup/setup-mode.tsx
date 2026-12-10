"use client";

import { createContext, useContext, type ReactNode } from "react";
import { Lock } from "lucide-react";

type SetupMode = {
  /** True when the caller may change the tenant's academic structure or facilities. */
  canConfigure: boolean;
};

// Default true keeps every screen outside the gated sections unchanged.
const SetupModeContext = createContext<SetupMode>({ canConfigure: true });

export function SetupModeProvider({
  canConfigure,
  children,
}: {
  canConfigure: boolean;
  children: ReactNode;
}) {
  return (
    <SetupModeContext.Provider value={{ canConfigure }}>
      {children}
    </SetupModeContext.Provider>
  );
}

export function useSetupMode() {
  return useContext(SetupModeContext);
}

/** Shown in place of a form the caller may not use. */
export function SetupLockedNotice() {
  return (
    <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-300">
      <Lock className="mt-0.5 size-3.5 shrink-0" />
      <p>
        Your institution did not opt into self-service setup. Acadence platform
        staff maintain the academic structure and facilities. Ask platform staff
        to make a change.
      </p>
    </div>
  );
}
