import Link from "next/link";
import type { ReactNode } from "react";
import { GraduationCap } from "lucide-react";
import { APP_NAME } from "@/config/site";

export default async function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-svh flex-col overflow-hidden bg-[#F5F8FE]">
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(160deg,#EEF5FF_0%,#F8FAFF_50%,#EAF2FF_100%)]" />
      <div aria-hidden className="orvia-grid-pattern pointer-events-none absolute inset-0 opacity-70" />
      <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 size-[24rem] rounded-full bg-[#2F6BFF]/12 blur-[90px]" />

      <header className="relative z-10 flex justify-center px-4 pt-8">
        <Link
          href="/"
          className="flex w-fit items-center gap-2.5"
          aria-label={`${APP_NAME} home`}
        >
          <span className="grid size-11 place-items-center rounded-[0.95rem] bg-gradient-to-br from-[#4A85FF] to-[#2153DA] text-white shadow-lg shadow-primary/30">
            <GraduationCap className="size-5" />
          </span>
          <span className="orvia-wordmark text-[1.5rem] font-bold text-[#071126]">Orvia</span>
        </Link>
      </header>

      <main className="relative z-10 flex flex-1 items-center justify-center px-4 py-8 sm:px-6 sm:py-10 lg:px-10 lg:py-12">
        <div className="w-full max-w-2xl">
          <div className="orvia-stagger">{children}</div>
        </div>
      </main>
    </div>
  );
}
