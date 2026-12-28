"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarRange,
  Check,
  CheckCircle2,
  FileText,
  GraduationCap,
  Headphones,
  Lock,
  Menu,
  ShieldCheck,
  Sparkles,
  UsersRound,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { APP_NAME } from "@/config/site";
import { COVER_IMAGES } from "@/config/visuals";

const capabilities = [
  {
    icon: CalendarRange,
    image: COVER_IMAGES.lectureHall,
    imageAlt: "Students in a modern lecture theatre",
    title: "Timetable",
    body: "Publish semester timetables with lecturer, room and group conflicts caught before students see them.",
  },
  {
    icon: Sparkles,
    image: COVER_IMAGES.studyLibrary,
    imageAlt: "Students studying with laptops in a bright library",
    title: "AI learning",
    body: "Explain concepts, summarise notes and generate practice questions from authorised course material.",
  },
  {
    icon: ShieldCheck,
    image: COVER_IMAGES.studentsCollab,
    imageAlt: "University students talking together on campus",
    title: "Attendance",
    body: "Traceable, auditable session attendance for students, lecturers and administrators.",
  },
  {
    icon: Headphones,
    image: COVER_IMAGES.tutorSession,
    imageAlt: "Students working together at a shared study table",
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
    <div className="min-h-svh overflow-x-clip bg-[#F5F8FE] text-foreground">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-white/8 bg-[#081327]/95 text-white shadow-[0_10px_40px_-24px_rgba(4,12,28,0.9)] backdrop-blur-xl">
        <div className="mx-auto flex h-[4.5rem] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex shrink-0 items-center gap-2.5" aria-label={`${APP_NAME} home`}>
            <span className="grid size-10 place-items-center rounded-[0.85rem] bg-gradient-to-br from-[#4A85FF] to-[#2153DA] text-white shadow-lg shadow-primary/30">
              <GraduationCap className="size-5" />
            </span>
            <span className="orvia-wordmark text-[1.35rem] font-bold">Orvia</span>
          </Link>

          <nav
            aria-label="Primary"
            className="hidden items-center gap-1 rounded-full border border-white/10 bg-white/5 p-1 text-sm md:flex"
          >
            {navLinks.map((link) => (
              <a
                key={link.label}
                href={link.href}
                className="rounded-full px-4 py-2 font-medium text-white/72 transition-colors hover:bg-white/10 hover:text-white"
              >
                {link.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <div ref={menuRef} className="relative md:hidden">
              <button
                type="button"
                aria-label="Open menu"
                aria-expanded={mobileOpen}
                onClick={() => setMobileOpen((v) => !v)}
                className="grid size-10 place-items-center rounded-xl border border-white/12 text-white/85 hover:bg-white/10"
              >
                {mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
              </button>
              {mobileOpen && (
                <div className="absolute right-0 top-12 z-50 w-52 rounded-2xl border border-white/12 bg-[#0C1A36] p-2 shadow-2xl">
                  {navLinks.map((link) => (
                    <a
                      key={link.label}
                      href={link.href}
                      onClick={() => setMobileOpen(false)}
                      className="block rounded-xl px-3 py-2.5 text-sm text-white/75 hover:bg-white/8 hover:text-white"
                    >
                      {link.label}
                    </a>
                  ))}
                  <div className="my-1.5 border-t border-white/10" />
                  <Link
                    href="/sign-in"
                    onClick={() => setMobileOpen(false)}
                    className="block rounded-xl px-3 py-2.5 text-sm text-white/75 hover:bg-white/8 hover:text-white"
                  >
                    Sign in
                  </Link>
                  <Link
                    href="/get-started"
                    onClick={() => setMobileOpen(false)}
                    className="mt-1 block rounded-xl bg-primary px-3 py-2.5 text-sm font-semibold text-white"
                  >
                    Get started
                  </Link>
                </div>
              )}
            </div>

            <Button
              asChild
              variant="ghost"
              className="hidden h-10 rounded-full border border-white/12 px-4 text-white hover:bg-white/10 hover:text-white sm:inline-flex"
            >
              <Link href="/sign-in">Sign in</Link>
            </Button>
            <Button asChild className="h-10 rounded-full px-4 sm:px-5">
              <Link href="/get-started">
                Get started
                <ArrowRight className="size-4" />
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section id="platform" className="relative isolate overflow-hidden">
          <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(160deg,#EEF5FF_0%,#F7FAFF_45%,#E9F2FF_100%)]" />
          <div aria-hidden className="orvia-grid-pattern pointer-events-none absolute inset-0 -z-10" />
          <div aria-hidden className="pointer-events-none absolute -left-24 top-10 -z-10 size-[26rem] rounded-full bg-[#2F6BFF]/12 blur-[90px]" />
          <div aria-hidden className="pointer-events-none absolute right-[-6rem] top-24 -z-10 size-[28rem] rounded-full bg-[#12B8A6]/10 blur-[100px]" />

          <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 pb-16 pt-12 sm:px-6 sm:pb-20 sm:pt-16 lg:grid-cols-[1.02fr_0.98fr] lg:gap-14 lg:px-8 lg:pb-24 lg:pt-20">
            <div className="orvia-stagger relative">
              <Badge
                variant="outline"
                className="mb-5 h-8 gap-2 rounded-full border-[#2F6BFF]/20 bg-white/75 px-3.5 text-[0.7rem] font-bold uppercase tracking-[0.16em] text-[#1C4FC8] shadow-sm backdrop-blur"
              >
                <span className="size-1.5 rounded-full bg-[#2F6BFF]" />
                One connected academic space
              </Badge>

              <h1 className="font-heading text-[2.65rem] font-extrabold leading-[1.02] tracking-[-0.045em] text-[#071126] sm:text-6xl lg:text-[4.35rem]">
                Make campus life
                <br />
                work <span className="relative inline-block text-[#2F6BFF]">smarter<span className="text-[#0B1630]">.</span></span>
              </h1>

              <p className="mt-5 max-w-xl text-[0.98rem] leading-relaxed text-[#56647D] sm:text-[1.05rem]">
                Timetables, learning, attendance and campus communication — connected
                in one place for students, lecturers, tutors and institution
                administrators.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Button asChild size="lg" className="h-12 rounded-full px-6 text-[0.95rem]">
                  <Link href="/sign-up">
                    Explore {APP_NAME}
                    <ArrowRight />
                  </Link>
                </Button>
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="h-12 rounded-full border-[#0B1630]/12 bg-white/75 px-6 text-[0.95rem] text-[#0B1630] backdrop-blur hover:bg-white"
                >
                  <Link href="/sign-in">Sign in</Link>
                </Button>
              </div>

              <div className="mt-6 flex max-w-xl items-start gap-2.5 rounded-2xl border border-[#2F6BFF]/10 bg-white/60 px-4 py-3 text-xs leading-relaxed text-[#63718A] backdrop-blur">
                <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-[#2F6BFF]/10 text-[0.65rem] font-bold text-[#2F6BFF]">
                  i
                </span>
                <p>
                  New institutions start with a verified onboarding request. Students
                  and staff join through an invitation or approved institution code.
                </p>
              </div>

              <div className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-[#4F5E77]">
                {["Secure by design", "Built for Nigerian institutions", "One connected space"].map((item) => (
                  <span key={item} className="inline-flex items-center gap-1.5">
                    <span className="grid size-4 place-items-center rounded-full bg-[#12B8A6]/15 text-[#0A8E80]">
                      <Check className="size-2.5" strokeWidth={3} />
                    </span>
                    {item}
                  </span>
                ))}
              </div>
            </div>

            {/* Campus photo + sample dashboard card */}
            <div className="orvia-stagger relative lg:pl-4" style={{ animationDelay: "120ms" }}>
              <div className="relative">
                <div className="relative h-[300px] overflow-hidden rounded-[2rem] bg-[#0A1630] shadow-[0_36px_80px_-40px_rgba(10,22,48,0.7)] ring-1 ring-white/60 sm:h-[420px] lg:h-[500px]">
                  <Image
                    src={COVER_IMAGES.heroCampus}
                    alt="Students walking across a modern Nigerian university campus"
                    fill
                    priority
                    sizes="(min-width: 1024px) 48vw, 100vw"
                    className="object-cover object-center"
                  />
                  <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#071229]/60 via-transparent to-transparent" />
                  <div className="absolute left-5 top-5 flex items-center gap-2 rounded-full border border-white/25 bg-[#071229]/55 px-3 py-1.5 text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-white backdrop-blur-md">
                    <span className="size-1.5 rounded-full bg-[#4ADE80]" />
                    Built for every campus
                  </div>
                  <div className="absolute bottom-5 right-5 hidden rounded-2xl border border-white/20 bg-white/12 px-4 py-3 text-white backdrop-blur-md sm:block">
                    <p className="text-[0.6rem] font-bold uppercase tracking-[0.16em] text-white/65">One platform</p>
                    <p className="mt-0.5 font-heading text-sm font-semibold">Students · Lecturers · Admins</p>
                  </div>
                </div>

                <div className="relative z-10 mx-3 -mt-20 rounded-[1.5rem] border border-white/70 bg-white/95 p-4 shadow-[0_34px_70px_-30px_rgba(10,22,48,0.45)] backdrop-blur-xl sm:mx-0 sm:-mt-28 sm:ml-[-2.5rem] sm:w-[88%] sm:p-5 lg:ml-[-4rem]">
                  <div className="flex items-center justify-between">
                    <p className="flex items-center gap-2 text-[0.66rem] font-bold uppercase tracking-[0.16em] text-[#6A7890]">
                      <span className="grid size-6 place-items-center rounded-lg bg-[#2F6BFF]/10 text-[#2F6BFF]">
                        <GraduationCap className="size-3.5" />
                      </span>
                      Your academic overview
                    </p>
                    <Badge variant="secondary" className="rounded-full text-[0.6rem]">
                      Sample data
                    </Badge>
                  </div>
                  <div className="mt-4 grid grid-cols-3 gap-2.5">
                    {[
                      { label: "Today's classes", value: "4", icon: CalendarRange, color: "text-[#2F6BFF]", bg: "bg-[#2F6BFF]/8" },
                      { label: "Pending tasks", value: "3", icon: CheckCircle2, color: "text-[#7C5CFF]", bg: "bg-[#7C5CFF]/8" },
                      { label: "Attendance", value: "92%", icon: UsersRound, color: "text-[#0EA592]", bg: "bg-[#12B8A6]/8" },
                    ].map((stat) => {
                      const Icon = stat.icon;
                      return (
                        <div key={stat.label} className="rounded-2xl border border-[#E4EBF6] bg-[#F8FAFE] p-3">
                          <div className="flex items-center gap-1.5">
                            <span className={`grid size-6 place-items-center rounded-lg ${stat.bg} ${stat.color}`}>
                              <Icon className="size-3.5" />
                            </span>
                            <p className="text-[0.58rem] font-semibold uppercase tracking-[0.08em] text-[#738098]">
                              {stat.label}
                            </p>
                          </div>
                          <p className="mt-2 font-heading text-[1.4rem] font-bold leading-none tabular-nums text-[#0B1630]">{stat.value}</p>
                        </div>
                      );
                    })}
                  </div>
                  <div className="mt-3 flex items-center justify-between rounded-2xl border border-[#2F6BFF]/18 bg-gradient-to-r from-[#EAF2FF] to-[#F4F8FF] px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <span className="grid size-8 place-items-center rounded-xl bg-white text-[#2F6BFF] shadow-sm">
                        <CalendarRange className="size-4" />
                      </span>
                      <div>
                        <p className="text-[0.62rem] font-medium uppercase tracking-[0.1em] text-[#6A7890]">Next class</p>
                        <p className="text-[0.8rem] font-semibold text-[#0B1630]">Digital systems · 10:00 AM</p>
                      </div>
                    </div>
                    <ArrowUpRight className="size-4 text-[#2F6BFF]" />
                  </div>
                  <div className="mt-3 space-y-1.5">
                    {[
                      "09:00  •  Computer architecture",
                      "11:00  •  Digital systems",
                      "14:00  •  Engineering mathematics",
                    ].map((line) => (
                      <div
                        key={line}
                        className="rounded-xl border border-[#E7EDF7] bg-white px-3 py-2 text-[0.76rem] font-medium text-[#3F4D65]"
                      >
                        {line}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Capability cards */}
        <section id="capabilities" className="relative bg-[#F5F8FE] py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-[0.68rem] font-bold uppercase tracking-[0.2em] text-[#2F6BFF]">One platform, every part of campus</p>
                <h2 className="mt-2 max-w-xl font-heading text-3xl font-bold leading-tight tracking-[-0.035em] text-[#071126] sm:text-[2.35rem]">
                  Everything your academic day needs
                </h2>
              </div>
              <p className="max-w-sm text-sm leading-relaxed text-[#62708A]">
                Purpose-built tools that share one source of truth, so nobody works from an old version.
              </p>
            </div>

            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
              {capabilities.map((item, index) => {
                const Icon = item.icon;
                return (
                  <article
                    key={item.title}
                    className="orvia-photo-card orvia-stagger flex flex-col"
                    style={{ animationDelay: `${index * 80}ms` }}
                  >
                    <div className="relative h-40 overflow-hidden">
                      <Image
                        src={item.image}
                        alt={item.imageAlt}
                        fill
                        sizes="(min-width: 1280px) 25vw, (min-width: 640px) 50vw, 100vw"
                        className="object-cover object-center transition-transform duration-700 ease-out hover:scale-105 motion-reduce:transition-none"
                      />
                      <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#071229]/65 via-[#071229]/10 to-transparent" />
                      <span className="absolute left-4 top-4 grid size-10 place-items-center rounded-[0.85rem] border border-white/25 bg-white/15 text-white shadow-lg backdrop-blur-md">
                        <Icon className="size-5" />
                      </span>
                      <span className="absolute bottom-3 right-4 font-heading text-[0.65rem] font-bold tracking-[0.18em] text-white/65">
                        0{index + 1}
                      </span>
                    </div>
                    <div className="flex flex-1 flex-col p-5">
                      <h3 className="font-heading text-lg font-semibold tracking-[-0.02em] text-[#0B1630]">{item.title}</h3>
                      <p className="mt-2 text-sm leading-relaxed text-[#62708A]">{item.body}</p>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* How it works + Trust */}
        <section id="solutions" className="relative overflow-hidden bg-[#081327] py-16 text-white sm:py-20">
          <div aria-hidden className="pointer-events-none absolute -left-32 top-0 size-[30rem] rounded-full bg-[#2F6BFF]/20 blur-[110px]" />
          <div aria-hidden className="pointer-events-none absolute -right-24 bottom-0 size-[26rem] rounded-full bg-[#12B8A6]/14 blur-[110px]" />

          <div className="relative mx-auto grid max-w-7xl gap-6 px-4 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:px-8">
            <div id="how-it-works" className="rounded-[1.75rem] border border-white/10 bg-white/[0.055] p-6 backdrop-blur-sm sm:p-8">
              <p className="text-[0.68rem] font-bold uppercase tracking-[0.2em] text-[#8DB7FF]">Simple by design</p>
              <h2 className="mt-2 font-heading text-3xl font-bold tracking-[-0.035em]">How it works</h2>
              <ol className="mt-7 space-y-0">
                {howItWorks.map((step, i) => (
                  <li key={step.title} className="relative flex gap-4 pb-7 last:pb-0">
                    {i < howItWorks.length - 1 && (
                      <span aria-hidden className="absolute left-[1.05rem] top-9 h-[calc(100%-2.25rem)] w-px bg-gradient-to-b from-[#4A85FF]/60 to-white/8" />
                    )}
                    <span className="relative z-10 grid size-[2.1rem] shrink-0 place-items-center rounded-full border border-[#6EA0FF]/40 bg-[#12274F] font-heading text-xs font-bold text-[#B8D3FF]">
                      {i + 1}
                    </span>
                    <div className="pt-0.5">
                      <p className="font-heading text-[0.95rem] font-semibold text-white">{step.title}</p>
                      <p className="mt-1 text-sm leading-relaxed text-white/58">{step.body}</p>
                    </div>
                  </li>
                ))}
              </ol>

              <div className="mt-8 flex flex-wrap gap-2 border-t border-white/10 pt-6">
                <Button asChild className="h-10 rounded-full px-5">
                  <Link href="/get-started">
                    Start with Orvia
                    <ArrowRight />
                  </Link>
                </Button>
                <Button asChild variant="ghost" className="h-10 rounded-full px-4 text-white hover:bg-white/10 hover:text-white">
                  <Link href="/sign-in">Open workspace</Link>
                </Button>
              </div>
            </div>

            <div id="institutions" className="relative min-h-[26rem] overflow-hidden rounded-[1.75rem] border border-white/10 bg-[#0D1D3D]">
              <Image
                src={COVER_IMAGES.campusHall}
                alt="Columned university hall at golden hour"
                fill
                sizes="(min-width: 1024px) 52vw, 100vw"
                className="object-cover object-center"
              />
              <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-[#061025]/96 via-[#061025]/82 to-[#061025]/25" />
              <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#061025]/75 via-transparent to-transparent" />

              <div className="relative flex h-full flex-col justify-end p-6 sm:p-8">
                <span className="inline-flex w-fit items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-[0.62rem] font-bold uppercase tracking-[0.16em] text-white/80 backdrop-blur">
                  <ShieldCheck className="size-3.5 text-[#8DB7FF]" />
                  Built for institutional trust
                </span>
                <h2 className="mt-4 max-w-md font-heading text-3xl font-bold leading-tight tracking-[-0.035em] sm:text-[2.25rem]">
                  Trust and governance
                </h2>
                <p className="mt-3 max-w-lg text-sm leading-relaxed text-white/70">
                  Institution-level data isolation, role-based access, audit trails for
                  changes, secure exports and privacy-aware handling of student records.
                </p>
                <div className="mt-6 grid gap-2.5 sm:grid-cols-3">
                  {[
                    { icon: Lock, label: "Row-level security" },
                    { icon: UsersRound, label: "Least-privilege roles" },
                    { icon: FileText, label: "Audit log" },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <div
                        key={item.label}
                        className="flex items-center gap-2.5 rounded-2xl border border-white/15 bg-white/10 px-3.5 py-3 text-xs font-semibold text-white backdrop-blur-md"
                      >
                        <Icon className="size-4 shrink-0 text-[#8DB7FF]" />
                        {item.label}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer id="resources" className="border-t border-white/8 bg-[#071126] text-white">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-sm">
              <div className="flex items-center gap-2.5">
                <span className="grid size-10 place-items-center rounded-[0.85rem] bg-gradient-to-br from-[#4A85FF] to-[#2153DA] text-white shadow-lg shadow-primary/30">
                  <GraduationCap className="size-5" />
                </span>
                <span className="orvia-wordmark text-[1.25rem] font-bold">Orvia</span>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-white/55">
                One connected academic space. Timetables, learning, attendance and
                campus communication for every role.
              </p>
            </div>

            <nav aria-label="Footer" className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
              <span className="cursor-default text-white/58">About</span>
              <span className="cursor-default text-white/58">Contact</span>
              <span className="cursor-default text-white/58">Help</span>
              <span className="cursor-default text-white/58">Privacy</span>
              <span className="cursor-default text-white/58">Terms</span>
              <Link href="/sign-in" className="text-white/75 transition-colors hover:text-white">
                Sign in
              </Link>
              <Button asChild size="sm" className="h-9 rounded-full px-4">
                <Link href="/get-started">Get started</Link>
              </Button>
            </nav>
          </div>

          <div className="mt-8 flex flex-col gap-2 border-t border-white/8 pt-5 text-xs text-white/38 sm:flex-row sm:items-center sm:justify-between">
            <span>© {new Date().getFullYear()} {APP_NAME}. All rights reserved.</span>
            <span>Built for universities, polytechnics and colleges.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
