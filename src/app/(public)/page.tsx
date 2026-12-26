"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  CalendarRange,
  GraduationCap,
  Headphones,
  Lock,
  Menu,
  ShieldCheck,
  Sparkles,
  UsersRound,
  FileText,
  CheckCircle2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { APP_NAME } from "@/config/site";

const capabilities = [
  {
    icon: CalendarRange,
    title: "Timetable",
    body: "Publish semester timetables with lecturer, room and group conflicts caught before students see them.",
  },
  {
    icon: Sparkles,
    title: "AI learning",
    body: "Explain concepts, summarise notes and generate practice questions from authorised course material.",
  },
  {
    icon: ShieldCheck,
    title: "Attendance",
    body: "Traceable, auditable session attendance for students, lecturers and administrators.",
  },
  {
    icon: Headphones,
    title: "Tutor support",
    body: "Verified tutors, availability, booking and session feedback in one place.",
  },
];

const howItWorks = [
  {
    title: "Institution setup",
    body: "Profile, faculties, sessions, programmes and courses.",
  },
  {
    title: "User onboarding",
    body: "Invite or approved self-registration, then role confirmation.",
  },
  {
    title: "Daily academic workspace",
    body: "Timetable, courses, AI learning, attendance and messages.",
  },
];

const navLinks = [
  { href: "#platform", label: "Platform" },
  { href: "#solutions", label: "Solutions" },
  { href: "#institutions", label: "Institutions" },
  { href: "#resources", label: "Resources" },
];

export default function LandingPage() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!mobileOpen) return;
    function handlePointerDown(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMobileOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setMobileOpen(false);
    }
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [mobileOpen]);

  return (
    <div className="min-h-svh bg-background text-foreground">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-sidebar text-sidebar-foreground shadow-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground">
              <GraduationCap className="size-5" />
            </span>
            <span className="text-lg font-semibold tracking-tight">{APP_NAME}</span>
          </Link>

          <nav
            aria-label="Primary"
            className="hidden items-center gap-6 text-sm md:flex"
          >
            {navLinks.map((link) => (
              <Link
                key={link.label}
                href={link.href}
                className="text-sidebar-foreground/80 transition-colors hover:text-sidebar-foreground"
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <div ref={menuRef} className="relative md:hidden">
              <button
                type="button"
                aria-label="Open menu"
                aria-expanded={mobileOpen}
                onClick={() => setMobileOpen((v) => !v)}
                className="rounded-lg p-3 text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-foreground"
              >
                <Menu className="size-5" />
              </button>
              {mobileOpen && (
                <div className="absolute right-0 top-12 z-40 w-44 rounded-xl border border-sidebar-border bg-sidebar p-2 shadow-lg">
                  {navLinks.map((link) => (
                    <Link
                      key={link.label}
                      href={link.href}
                      onClick={() => setMobileOpen(false)}
                      className="block rounded-lg px-3 py-2 text-sm text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                    >
                      {link.label}
                    </Link>
                  ))}
                  <div className="my-1 border-t border-sidebar-border" />
                  <Link
                    href="/sign-in"
                    onClick={() => setMobileOpen(false)}
                    className="block rounded-lg px-3 py-2 text-sm text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                  >
                    Sign in
                  </Link>
                  <Link
                    href="/get-started"
                    onClick={() => setMobileOpen(false)}
                    className="block rounded-lg px-3 py-2 text-sm font-medium text-primary hover:bg-sidebar-accent"
                  >
                    Get started
                  </Link>
                </div>
              )}
            </div>

            <Button
              asChild
              variant="ghost"
              className="hidden h-11 text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground sm:inline-flex sm:h-9"
            >
              <Link href="/sign-in">Sign in</Link>
            </Button>
            <Button asChild className="h-11 rounded-xl sm:h-9">
              <Link href="/get-started">Get started</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-col gap-16 px-4 py-10 sm:px-6 lg:px-8">
        {/* Hero */}
        <section
          id="platform"
          className="relative grid items-center gap-10 overflow-hidden rounded-3xl bg-gradient-to-br from-[#EEF4FC] via-[#F5F7FC] to-[#E8F0FE] p-8 sm:p-12 lg:grid-cols-2"
        >
          {/* Abstract blue shapes */}
          <div
            aria-hidden
            className="pointer-events-none absolute -left-16 -top-16 h-64 w-64 rounded-full bg-primary/10 blur-3xl"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute -right-10 top-1/3 h-72 w-72 rounded-full bg-primary/10 blur-3xl"
          />

          <div className="relative">
            <Badge variant="outline" className="mb-4 border-primary/40 bg-[#D2E3FC] text-[#174EA6]">
              One connected academic space
            </Badge>
            <h1 className="text-4xl font-bold leading-tight tracking-tight text-[#071126] sm:text-5xl">
              Make campus life
              <br />
              work smarter.
            </h1>
            <p className="mt-4 max-w-lg text-muted-foreground">
              Timetables, learning, attendance and campus communication — connected
              in one place for students, lecturers, tutors and institution
              administrators.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button asChild size="lg" className="rounded-xl">
                <Link href="/sign-up">
                  Explore {APP_NAME}
                  <ArrowRight />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="rounded-xl">
                <Link href="/sign-in">Sign in</Link>
              </Button>
            </div>
            <div className="mt-4 flex items-start gap-2 text-xs text-muted-foreground">
              <span className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full bg-primary/10 text-[0.6rem] font-bold text-primary">
                i
              </span>
              <p>
                New institutions start with a verified onboarding request. Students
                and staff join through an invitation or approved institution code.
              </p>
            </div>
          </div>

          {/* Sample dashboard card */}
          <div className="relative overflow-hidden rounded-3xl">
            <Image
              src="/images/landing/campus-hero.png"
              alt="Modern university campus building"
              fill
              sizes="(min-width: 1024px) 50vw, 100vw"
              className="object-cover opacity-30"
              priority
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-[#EEF4FC]/80 via-transparent to-[#E8F0FE]/60" aria-hidden="true" />
            <div className="pointer-events-none absolute -inset-6 -z-10 rounded-3xl bg-primary/20 blur-3xl" aria-hidden="true" />
            <div className="relative z-10 rounded-2xl border border-border/70 bg-card p-5 shadow-2xl shadow-primary/10 transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-2xl motion-reduce:transition-none motion-reduce:hover:translate-y-0 sm:p-6">
              <div className="flex items-center justify-between">
                <p className="text-[0.7rem] font-medium uppercase tracking-[0.16em] text-muted-foreground">
                  Your academic overview
                </p>
                <Badge variant="secondary" className="text-[0.65rem]">
                  Sample data
                </Badge>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-3">
                {[
                  { label: "Today's classes", value: "4", icon: CalendarRange, color: "text-primary" },
                  { label: "Pending tasks", value: "3", icon: CheckCircle2, color: "text-chart-3" },
                  { label: "Attendance", value: "92%", icon: UsersRound, color: "text-chart-4" },
                ].map((stat) => {
                  const Icon = stat.icon;
                  return (
                    <div
                      key={stat.label}
                      className="rounded-xl border border-border/60 bg-muted/30 p-3"
                    >
                      <div className="flex items-center gap-1.5">
                        <Icon className={`size-3.5 ${stat.color}`} />
                        <p className="text-[0.65rem] uppercase tracking-[0.12em] text-muted-foreground">
                          {stat.label}
                        </p>
                      </div>
                      <p className="mt-1 text-2xl font-semibold tabular-nums">{stat.value}</p>
                    </div>
                  );
                })}
              </div>
              <div className="mt-4 flex items-center justify-between rounded-xl border border-primary/20 bg-[#E8F0FE] px-4 py-3">
                <div className="flex items-center gap-2">
                  <GraduationCap className="size-4 text-primary" />
                  <div>
                    <p className="text-xs text-muted-foreground">Next class</p>
                    <p className="text-sm font-semibold">Digital systems · 1000 AM</p>
                  </div>
                </div>
                <span className="text-muted-foreground">›</span>
              </div>
              <div className="mt-4 space-y-2">
                {[
                  "09:00  •  Computer architecture",
                  "11:00  •  Digital systems",
                  "14:00  •  Engineering mathematics",
                ].map((line) => (
                  <div
                    key={line}
                    className="rounded-lg border border-border/50 bg-card px-3 py-2 text-sm"
                  >
                    {line}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Capability cards */}
        <section
          id="capabilities"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          {capabilities.map((item, index) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="orvia-stagger rounded-2xl border border-border/70 bg-card p-5 transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-lg motion-reduce:transition-none motion-reduce:hover:translate-y-0"
                style={{ animationDelay: `${index * 80}ms` }}
              >
                <span className="grid size-10 place-items-center rounded-xl bg-primary/12 text-primary ring-1 ring-primary/25">
                  <Icon className="size-5" />
                </span>
                <h2 className="mt-4 text-base font-semibold">{item.title}</h2>
                <p className="mt-1.5 text-sm text-muted-foreground">{item.body}</p>
              </div>
            );
          })}
        </section>

        {/* How it works + Trust */}
        <section
          id="solutions"
          className="grid gap-6 lg:grid-cols-2"
        >
          <div className="rounded-2xl border border-border/70 bg-card p-6 transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-md motion-reduce:transition-none motion-reduce:hover:translate-y-0">
            <h2 className="text-xl font-semibold">How it works</h2>
            <ol className="mt-4 space-y-4">
              {howItWorks.map((step, i) => (
                <li key={step.title} className="flex gap-4">
                  <div className="flex flex-col items-center">
                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                      {i + 1}
                    </span>
                    {i < howItWorks.length - 1 && (
                      <span className="mt-1 h-full w-px bg-border" />
                    )}
                  </div>
                  <div className="pb-2">
                    <p className="text-sm font-semibold text-foreground">{step.title}</p>
                    <p className="mt-0.5 text-sm text-muted-foreground">{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>

          <div
            id="institutions"
            className="relative overflow-hidden rounded-2xl border border-border/70 bg-gradient-to-br from-[#E8F0FE] to-[#F0F5FE] p-6 transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-md motion-reduce:transition-none motion-reduce:hover:translate-y-0"
          >
            {/* Building illustration */}
            <div
              aria-hidden
              className="pointer-events-none absolute bottom-0 right-0 h-32 w-48 opacity-30"
            >
              <svg viewBox="0 0 200 120" className="h-full w-full text-primary" fill="currentColor">
                <rect x="40" y="30" width="120" height="90" rx="4" className="text-primary/40" fill="currentColor" />
                <polygon points="30,30 100,5 170,30" className="text-primary/60" fill="currentColor" />
                <rect x="0" y="100" width="200" height="20" className="text-primary/30" fill="currentColor" />
              </svg>
            </div>

            <h2 className="relative text-xl font-semibold">Trust and governance</h2>
            <p className="relative mt-3 text-sm text-muted-foreground">
              Institution-level data isolation, role-based access, audit trails for
              changes, secure exports and privacy-aware handling of student records.
            </p>
            <div className="relative mt-5 flex items-center divide-x divide-border/60">
              <div className="flex flex-1 flex-col items-center gap-1.5 px-2 text-center">
                <Lock className="size-5 text-primary" />
                <span className="text-xs font-medium">Row-level security</span>
              </div>
              <div className="flex flex-1 flex-col items-center gap-1.5 px-2 text-center">
                <UsersRound className="size-5 text-primary" />
                <span className="text-xs font-medium">Least-privilege roles</span>
              </div>
              <div className="flex flex-1 flex-col items-center gap-1.5 px-2 text-center">
                <FileText className="size-5 text-primary" />
                <span className="text-xs font-medium">Audit log</span>
              </div>
            </div>
          </div>
        </section>

        {/* Footer */}
        <footer
          id="resources"
          className="rounded-2xl bg-sidebar px-6 py-6 text-sidebar-foreground"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <span className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground">
                <GraduationCap className="size-4" />
              </span>
              <span className="text-sm font-semibold">{APP_NAME}</span>
              <span className="text-sidebar-foreground/40">|</span>
              <span className="text-xs text-sidebar-foreground/70">
                Orvia · One connected academic space.
              </span>
            </div>
            <nav
              aria-label="Footer"
              className="flex flex-wrap items-center gap-4 text-xs"
            >
              <span className="text-sidebar-foreground/70">About</span>
              <span className="text-sidebar-foreground/70">Contact</span>
              <span className="text-sidebar-foreground/70">Help</span>
              <span className="text-sidebar-foreground/70">Privacy</span>
              <span className="text-sidebar-foreground/70">Terms</span>
              <Link href="/sign-in" className="text-sidebar-foreground/70 hover:text-sidebar-foreground">
                Sign in
              </Link>
              <Button asChild size="sm" className="h-8 rounded-lg">
                <Link href="/get-started">Get started</Link>
              </Button>
            </nav>
          </div>
        </footer>
      </main>
    </div>
  );
}