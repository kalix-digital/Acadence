"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  ChevronRight,
  GraduationCap,
  Loader2,
  LogOut,
  Menu,
  Plus,
  Search,
  UserRound,
  Building2,
} from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { SidebarNav } from "@/components/layout/app-sidebar";
import { InstitutionSwitcher } from "@/components/layout/institution-switcher";
import { clearActiveInstitutionAction } from "@/app/(auth)/actions";
import { createClient } from "@/lib/supabase/client";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { breadcrumbForPath } from "@/config/visuals";
import type { ShellIdentity } from "@/components/layout/dashboard-shell";

const notifications = [
  { title: "Timetable v3 published", detail: "Computer Science · 400 level", time: "12m" },
  { title: "Change request approved", detail: "MTH 201 · Tuesday 08:00", time: "48m" },
  { title: "Conflict detected", detail: "CSC 401 overlaps CSC 305", time: "2h" },
];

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

export function Topbar({ identity }: { identity: ShellIdentity }) {
  const pathname = usePathname();
  const variant = identity.variant ?? "institution";
  const homeHref = identity.homeHref ?? (variant === "platform" ? "/platform" : "/institution");
  const homeLabel =
    variant === "platform"
      ? "Platform home"
      : identity.homeHref === "/student"
        ? "Student dashboard"
        : identity.homeHref === "/lecturer"
          ? "Lecturer dashboard"
          : identity.role === "staff"
            ? "Staff home"
            : "Institution dashboard";
  const institutions = identity.institutions ?? [];
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const trail = breadcrumbForPath(pathname);
  // The root link already names the section (institution, portal or platform),
  // so drop the duplicate first crumb and keep every step after it.
  const crumbs = trail.length > 1 ? trail.slice(1) : trail;
  const rootLabel = variant === "platform" ? "Orvia platform" : identity.institutionName;

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await Promise.allSettled([
        createClient().auth.signOut(),
        clearActiveInstitutionAction(),
      ]);
    } finally {
      window.location.assign("/auth/clear-institution?next=/sign-in");
    }
  }

  return (
    <header className="glass-panel sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border/70 px-4 lg:px-8">
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetTrigger asChild>
          <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open navigation">
            <Menu />
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="w-72 border-sidebar-border bg-sidebar p-0">
          <SheetTitle className="sr-only">Orvia navigation</SheetTitle>
          <SidebarNav
            capabilities={identity.capabilities}
            roleLabel={identity.roleLabel}
            role={identity.role}
            variant={variant}
            onNavigate={() => setMobileOpen(false)}
          />
        </SheetContent>
      </Sheet>

      <Link
        href={homeHref}
        aria-label="Orvia home"
        className="flex items-center gap-2 md:hidden"
      >
        <span className="grid size-8 place-items-center rounded-[0.7rem] bg-gradient-to-br from-[#4A85FF] to-[#2153DA] text-white shadow-md shadow-primary/25">
          <GraduationCap className="size-4" />
        </span>
        <span className="orvia-wordmark text-[0.95rem] font-bold text-foreground">Orvia</span>
      </Link>

      <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-1.5 text-sm md:flex">
        <Link
          href={homeHref}
          className="max-w-[13rem] truncate font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          {rootLabel}
        </Link>
        {crumbs.map((crumb, index) => (
          <span key={crumb.href} className="flex min-w-0 items-center gap-1.5">
            <ChevronRight className="size-3.5 shrink-0 text-muted-foreground/45" />
            {index === crumbs.length - 1 ? (
              <span className="truncate font-semibold text-foreground">{crumb.label}</span>
            ) : (
              <Link
                href={crumb.href}
                className="truncate text-muted-foreground transition-colors hover:text-foreground"
              >
                {crumb.label}
              </Link>
            )}
          </span>
        ))}
      </nav>

      {variant === "institution" && institutions.length > 1 && (
        <InstitutionSwitcher
          institutions={institutions}
          activeId={identity.activeInstitutionId ?? null}
        />
      )}

      <div className="relative ml-auto hidden w-full max-w-xs sm:block lg:max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          placeholder="Search courses, lecturers, rooms…"
          aria-label="Search Orvia"
          className="h-10 rounded-2xl border-border/70 bg-card/80 pl-9 pr-14 shadow-[0_1px_2px_rgba(10,22,48,0.04)]"
        />
        <kbd className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded-md border border-border bg-muted/60 px-1.5 py-0.5 text-[0.6rem] text-muted-foreground sm:block">
          ⌘K
        </kbd>
      </div>

      <div className="ml-auto flex items-center gap-1 sm:ml-0">
        <ThemeToggle />

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="relative rounded-full" aria-label="Notifications">
              <Bell />
              <span className="absolute right-2.5 top-2.5 size-1.5 rounded-full bg-[#FF5A5F] ring-2 ring-background" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-72 rounded-2xl">
            <DropdownMenuLabel className="flex items-center justify-between">
              Notifications
              <Badge variant="secondary">{notifications.length} new</Badge>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {notifications.map((item) => (
              <DropdownMenuItem key={item.title} className="flex-col items-start gap-0.5 py-2">
                <span className="text-sm font-medium">{item.title}</span>
                <span className="text-xs text-muted-foreground">{item.detail}</span>
                <span className="text-[0.65rem] uppercase tracking-wide text-muted-foreground/70">
                  {item.time} ago
                </span>
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <div className="px-2 py-1.5 text-center text-xs text-muted-foreground">
              Notification centre ships in Phase 11
            </div>
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="ml-1 flex items-center gap-2 rounded-2xl p-1 pr-2 transition-colors hover:bg-accent"
              aria-label="Account menu"
            >
              <Avatar className="size-8 ring-1 ring-border">
                <AvatarFallback className="bg-primary/12 text-[0.7rem] font-semibold text-primary">
                  {initials(identity.user.name)}
                </AvatarFallback>
              </Avatar>
              <span className="hidden text-left leading-tight xl:block">
                <span className="block text-xs font-semibold">{identity.user.name}</span>
                <span className="block text-[0.65rem] text-muted-foreground">
                  {identity.roleLabel}
                </span>
              </span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56 rounded-2xl">
            <DropdownMenuLabel>
              <span className="block text-sm">{identity.user.name}</span>
              <span className="block truncate text-xs font-normal text-muted-foreground">
                {identity.user.email}
              </span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {identity.role === "student" && (
              <DropdownMenuItem asChild>
                <Link href="/student/profile">
                  <UserRound /> Profile
                </Link>
              </DropdownMenuItem>
            )}
            <DropdownMenuItem asChild>
              <Link href={homeHref}>
                <Building2 /> {homeLabel}
              </Link>
            </DropdownMenuItem>
            {variant === "institution" &&
              identity.capabilities.includes("manage_members") && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link href="/institution/members">
                      <Plus /> Invite a colleague
                    </Link>
                  </DropdownMenuItem>
                </>
              )}
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={(event) => {
                event.preventDefault();
                void handleSignOut();
              }}
              disabled={signingOut}
            >
              {signingOut ? <Loader2 className="animate-spin" /> : <LogOut />}
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
