"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarRange,
  GraduationCap,
  Menu,
  ShieldCheck,
  Sparkles,
  UsersRound,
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
    icon: UsersRound,
    title: "Tutor support",
    body: "Verified tutors, availability, booking and session feedback in one place.",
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
                    href="/sign-up"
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
              <Link href="/sign-up">Get started</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-col gap-16 px-4 py-10 sm:px-6 lg:px-8">
        <section
          id="platform"
          className="orvia-hero-bg relative overflow-hidden rounded-3xl p-8 text-white shadow-2xl shadow-primary/20 sm:p-12 lg:grid lg:grid-cols-2 lg:items-center lg:gap-10"
        >
          <div>
            <Badge variant="outline" className="mb-4 border-white/30 text-white/90">
              One connected academic space
            </Badge>
            <h1 className="text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
              Make campus life work smarter.
            </h1>
            <p className="mt-4 max-w-lg text-white/80">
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
              <Button asChild size="lg" variant="outline" className="rounded-xl border-white/40 text-white hover:bg-white/10 hover:text-white">
                <Link href="/sign-in">Sign in</Link>
              </Button>
            </div>
            <p className="mt-4 text-xs text-white/70">
              New institutions start with a verified onboarding request. Students
              and staff join through an invitation or approved institution code.
            </p>
          </div>

          <div className="relative">
            <div className="pointer-events-none absolute -inset-6 -z-10 rounded-3xl bg-primary/40 blur-3xl" aria-hidden="true" />
            <div className="rounded-2xl border border-border/70 bg-card p-6 shadow-2xl shadow-primary/10 transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-2xl motion-reduce:transition-none motion-reduce:hover:translate-y-0">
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
                ["Today's classes", "4"],
                ["Pending tasks", "3"],
                ["Attendance", "92%"],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="rounded-xl border border-border/60 bg-muted/30 p-3"
                >
                  <p className="text-[0.65rem] uppercase tracking-[0.12em] text-muted-foreground">
                    {label}
                  </p>
                  <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
                </div>
              ))}
            </div>
            <div className="mt-4 rounded-xl border border-border/60 bg-muted/20 px-4 py-3">
              <p className="text-xs text-muted-foreground">Next</p>
              <p className="text-sm font-semibold">Digital systems · 10:00 AM</p>
            </div>
            <div className="mt-4 space-y-2">
              {[
                "09:00 • Computer architecture",
                "11:00 • Digital systems",
                "14:00 • Engineering mathematics",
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

        <section
          id="solutions"
          className="grid gap-6 lg:grid-cols-2"
        >
          <div className="rounded-2xl border border-border/70 bg-card p-6 transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-md motion-reduce:transition-none motion-reduce:hover:translate-y-0">
            <h2 className="text-xl font-semibold">How it works</h2>
            <ol className="mt-4 space-y-3 text-sm text-muted-foreground">
              <li className="flex gap-3">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-chart-2" />
                <span>Institution setup: profile, faculties, sessions, programmes and courses.</span>
              </li>
              <li className="flex gap-3">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-chart-2" />
                <span>User onboarding: invite or approved self-registration, then role confirmation.</span>
              </li>
              <li className="flex gap-3">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-chart-2" />
                <span>Daily academic workspace: timetable, courses, AI learning, attendance and messages.</span>
              </li>
            </ol>
          </div>
          <div
            id="institutions"
            className="rounded-2xl border border-border/70 bg-card p-6 transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-md motion-reduce:transition-none motion-reduce:hover:translate-y-0"
          >
            <h2 className="text-xl font-semibold">Trust and governance</h2>
            <p className="mt-3 text-sm text-muted-foreground">
              Institution-level data isolation, role-based access, audit trails for
              changes, secure exports and privacy-aware handling of student records.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Badge variant="secondary">Row-level security</Badge>
              <Badge variant="secondary">Least-privilege roles</Badge>
              <Badge variant="secondary">Audit log</Badge>
            </div>
          </div>
        </section>

        <footer
          id="resources"
          className="border-t border-border/60 pt-6 text-xs text-muted-foreground"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <span>{APP_NAME} · One connected academic space.</span>
            <nav
              aria-label="Footer"
              className="flex flex-wrap gap-4"
            >
              <span>About</span>
              <span>Contact</span>
              <span>Help</span>
              <span>Privacy</span>
              <span>Terms</span>
              <Link href="/sign-in" className="hover:text-foreground">Sign in</Link>
              <Link href="/sign-up" className="hover:text-foreground">Get started</Link>
            </nav>
          </div>
        </footer>
      </main>
    </div>
  );
}