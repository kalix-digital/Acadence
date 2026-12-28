"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { GraduationCap } from "lucide-react";
import { railItemsFor } from "@/config/navigation";
import { cn } from "@/lib/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import type { ShellIdentity } from "@/components/layout/dashboard-shell";

function initials(name: string) {
  return name
    .replace(/^(Dr\.|Prof\.|Mrs\.|Mr\.|Ms\.)\s+/, "")
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export function IconRail({ identity }: { identity: ShellIdentity }) {
  const pathname = usePathname();
  const homeHref =
    identity.homeHref ??
    (identity.variant === "platform" ? "/platform" : "/institution");
  const items = railItemsFor(identity.variant ?? "institution", identity.role).filter(
    (item) => !item.capability || identity.capabilities.includes(item.capability),
  );
  // Match the sidebar rule: one active item, preferring the most specific path.
  const visibleHrefs = items.map((item) => item.href);
  const activeHref = visibleHrefs.includes(pathname)
    ? pathname
    : (visibleHrefs
        .filter((href) => pathname.startsWith(`${href}/`))
        .sort((a, b) => b.length - a.length)[0] ?? null);

  return (
    <aside className="hidden w-[68px] shrink-0 flex-col items-center gap-2 border-r border-white/8 bg-[#081327] py-5 lg:flex">
      <Link
        href={homeHref}
        aria-label="Orvia home"
        className="mb-4 grid size-10 place-items-center rounded-[0.9rem] bg-gradient-to-br from-[#4A85FF] to-[#2153DA] text-white shadow-lg shadow-primary/30"
      >
        <GraduationCap className="size-5" />
      </Link>

      <nav className="flex flex-1 flex-col items-center gap-1.5">
        {items.map((item) => {
          const Icon = item.icon;
          const active = item.href === activeHref;
          const planned = Boolean(item.phase);

          return (
            <Tooltip key={item.label}>
              <TooltipTrigger asChild>
                <Link
                  href={item.href}
                  aria-label={item.label}
                  aria-current={active ? "page" : undefined}
                  aria-disabled={planned || undefined}
                  className={cn(
                    "grid size-10 place-items-center rounded-xl text-white/55 transition-colors hover:bg-white/8 hover:text-white",
                    active && "bg-white/10 text-[#8DB7FF] ring-1 ring-white/15",
                    planned && "text-white/30",
                  )}
                >
                  <Icon className="size-[1.15rem]" />
                </Link>
              </TooltipTrigger>
              <TooltipContent side="right">
                {item.label}
                {planned ? ` · Phase ${item.phase}` : ""}
              </TooltipContent>
            </Tooltip>
          );
        })}
      </nav>

      <Tooltip>
        <TooltipTrigger asChild>
          <Avatar className="size-9 ring-1 ring-white/15">
            <AvatarFallback className="bg-white/10 text-xs font-semibold text-white">
              {initials(identity.user.name)}
            </AvatarFallback>
          </Avatar>
        </TooltipTrigger>
        <TooltipContent side="right">
          {identity.user.name} · {identity.roleLabel}
        </TooltipContent>
      </Tooltip>
    </aside>
  );
}
