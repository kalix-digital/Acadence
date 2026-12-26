import Link from "next/link";
import type { ReactNode } from "react";
import { GraduationCap } from "lucide-react";
import { APP_NAME } from "@/config/site";

export default async function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative min-h-svh overflow-hidden bg-gradient-to-b from-[#EAF1FE] via-[#F0F5FE] to-[#F5F7FC]">
      {/* Abstract wave shapes (top corners) */}
      <div
        aria-hidden
        className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-primary/10 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -right-24 -top-20 h-80 w-80 rounded-full bg-primary/10 blur-3xl"
      />

      <main className="relative z-10 flex min-h-svh flex-col items-center justify-center px-5 py-10">
        <div className="w-full max-w-md">{children}</div>
      </main>

      {/* Campus building illustration at the bottom */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 z-0"
      >
        <svg
          viewBox="0 0 1200 260"
          className="h-44 w-full text-primary/20 sm:h-52"
          preserveAspectRatio="none"
          fill="currentColor"
        >
          {/* Ground */}
          <rect x="0" y="220" width="1200" height="40" className="text-primary/30" fill="currentColor" />
          {/* Building body */}
          <rect x="260" y="60" width="680" height="160" rx="6" className="text-primary/25" fill="currentColor" />
          {/* Roof */}
          <polygon points="240,60 600,10 960,60" className="text-primary/35" fill="currentColor" />
          {/* Windows grid */}
          {Array.from({ length: 6 }).map((_, r) =>
            Array.from({ length: 10 }).map((_, c) => (
              <rect
                key={`${r}-${c}`}
                x={290 + c * 62}
                y={80 + r * 22}
                width="34"
                height="14"
                rx="2"
                className="text-white/40"
                fill="currentColor"
              />
            )),
          )}
          {/* Trees */}
          <circle cx="180" cy="190" r="26" className="text-chart-2/40" fill="currentColor" />
          <rect x="174" y="190" width="12" height="30" className="text-primary/40" fill="currentColor" />
          <circle cx="1020" cy="190" r="26" className="text-chart-2/40" fill="currentColor" />
          <rect x="1014" y="190" width="12" height="30" className="text-primary/40" fill="currentColor" />
        </svg>
        <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-[#071126]/90 to-transparent" />
      </div>
    </div>
  );
}