"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ChevronDown, GraduationCap } from "lucide-react";
import { sectionsFor, type NavSection } from "@/config/navigation";
import type { Capability } from "@/lib/auth/capabilities";
import type { MembershipRole } from "@/types/database";
import { cn } from "@/lib/utils";

function NavSectionBlock({
  section,
  capabilities,
  activeHref,
  onNavigate,
}: {
  section: NavSection;
  capabilities: Capability[];
  activeHref: string | null;
  onNavigate?: () => void;
}) {
  const [open, setOpen] = useState(true);
  const items = section.items.filter(
    (item) => !item.capability || capabilities.includes(item.capability),
  );

  if (items.length === 0) return null;

  return (
    <div className="space-y-1">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-[0.66rem] font-bold uppercase tracking-[0.18em] text-white/38 transition-colors hover:text-white/70"
      >
        {section.label}
        <ChevronDown
          className={cn("size-3.5 transition-transform", !open && "-rotate-90")}
        />
      </button>

      {open && (
        <ul className="space-y-0.5">
          {items.map((item) => {
            const Icon = item.icon;
            const active = item.href === activeHref;
            const planned = Boolean(item.phase);

            return (
              <li key={item.label}>
                <Link
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  aria-disabled={planned || undefined}
                  className={cn(
                    "group relative flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[0.82rem] font-medium text-white/68 transition-all duration-200",
                    active
                      ? "bg-gradient-to-r from-[#2F6BFF]/35 to-[#2F6BFF]/10 text-white shadow-[inset_0_0_0_1px_rgba(141,183,255,0.22)]"
                      : "hover:bg-white/7 hover:text-white",
                    planned && "text-white/32",
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "absolute left-0 h-5 w-[3px] rounded-r-full bg-[#7FB2FF] transition-opacity",
                      active ? "opacity-100" : "opacity-0",
                    )}
                  />
                  <Icon
                    className={cn(
                      "size-4 shrink-0",
                      active ? "text-[#8DB7FF]" : "text-white/45 group-hover:text-white/70",
                    )}
                  />
                  <span className="truncate">{item.label}</span>
                  {planned && (
                    <span className="ml-auto rounded-md border border-white/12 px-1.5 py-0.5 text-[0.55rem] uppercase tracking-wide text-white/35">
                      P{item.phase}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function SidebarNav({
  capabilities,
  roleLabel,
  role,
  onNavigate,
  variant = "institution",
}: {
  capabilities: Capability[];
  roleLabel: string;
  role?: MembershipRole;
  onNavigate?: () => void;
  /** Navigation entries carry icon components, so the tree is resolved here
   * inside the client bundle instead of being sent from a server component. */
  variant?: "institution" | "platform";
}) {
  const pathname = usePathname();
  const sections = sectionsFor(variant, role);
  // One entry is active at a time: an exact match wins, otherwise the most
  // specific section prefix wins, so nested routes never light up two items.
  const visibleHrefs = sections.flatMap((section) =>
    section.items
      .filter((item) => !item.capability || capabilities.includes(item.capability))
      .map((item) => item.href),
  );
  const activeHref = visibleHrefs.includes(pathname)
    ? pathname
    : (visibleHrefs
        .filter((href) => pathname.startsWith(`${href}/`))
        .sort((a, b) => b.length - a.length)[0] ?? null);

  return (
    <div className="flex h-full flex-col bg-gradient-to-b from-[#0A1630] to-[#0D1D3D]">
      <div className="flex items-center gap-3 px-5 py-5">
        <span className="grid size-10 place-items-center rounded-[0.85rem] bg-gradient-to-br from-[#4A85FF] to-[#2153DA] text-white shadow-lg shadow-primary/30">
          <GraduationCap className="size-5" />
        </span>
        <div className="leading-tight">
          <p className="orvia-wordmark text-[1.05rem] font-bold text-white">Orvia</p>
          <p className="text-[0.68rem] font-medium text-white/45">
            Academic operations
          </p>
        </div>
      </div>

      <div className="sidebar-scroll flex-1 space-y-5 overflow-y-auto px-3 pb-4">
        {sections.map((section) => (
          <NavSectionBlock
            key={section.id}
            section={section}
            capabilities={capabilities}
            activeHref={activeHref}
            onNavigate={onNavigate}
          />
        ))}
      </div>

      <div className="m-3 rounded-2xl border border-white/10 bg-white/6 p-3.5 backdrop-blur-sm">
        <p className="flex items-center gap-2 text-xs font-semibold text-white">
          <span className="size-1.5 rounded-full bg-[#2DD4BF]" />
          {roleLabel}
        </p>
        <p className="mt-1 text-[0.68rem] leading-relaxed text-white/45">
          Navigation is limited to your role.
        </p>
      </div>
    </div>
  );
}
