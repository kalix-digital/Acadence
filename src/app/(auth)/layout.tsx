import Link from "next/link";
import type { ReactNode } from "react";
import Image from "next/image";
import { GraduationCap, LockKeyhole, Sparkles, UsersRound } from "lucide-react";
import { APP_NAME } from "@/config/site";
import { COVER_IMAGES } from "@/config/visuals";

const benefits = [
  {
    icon: Sparkles,
    title: "One connected workspace",
    body: "Timetables, classes, notices and campus updates in one place.",
  },
  {
    icon: UsersRound,
    title: "Built for every role",
    body: "Students, lecturers and administrators each get the right view.",
  },
  {
    icon: LockKeyhole,
    title: "Access you can trust",
    body: "Role-based permissions and institution-level data isolation.",
  },
];

export default async function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-svh bg-[#F5F8FE] lg:grid lg:grid-cols-[minmax(0,0.88fr)_minmax(0,1.12fr)]">
      {/* Brand photo panel (desktop) */}
      <aside className="relative hidden min-h-svh overflow-hidden bg-[#081327] text-white lg:block">
        <Image
          src={COVER_IMAGES.campusHall}
          alt="Columned university hall at golden hour"
          fill
          priority
          sizes="45vw"
          className="object-cover object-center"
        />
        <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-[#061025]/92 via-[#061025]/68 to-[#061025]/95" />
        <div aria-hidden className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(47,107,255,0.35),transparent_58%)]" />

        <div className="relative z-10 flex h-full min-h-svh flex-col justify-between p-10 xl:p-14">
          <Link href="/" className="flex w-fit items-center gap-2.5" aria-label={`${APP_NAME} home`}>
            <span className="grid size-11 place-items-center rounded-[0.95rem] bg-gradient-to-br from-[#4A85FF] to-[#2153DA] text-white shadow-lg shadow-primary/30">
              <GraduationCap className="size-5" />
            </span>
            <span className="orvia-wordmark text-[1.5rem] font-bold">Orvia</span>
          </Link>

          <div className="max-w-lg">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-[0.65rem] font-bold uppercase tracking-[0.18em] text-white/85 backdrop-blur">
              <span className="size-1.5 rounded-full bg-[#4ADE80]" />
              One connected academic space
            </span>
            <h2 className="mt-5 font-heading text-[2.65rem] font-bold leading-[1.05] tracking-[-0.045em] xl:text-[3.15rem]">
              Make campus life
              <br />
              work smarter.
            </h2>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-white/68">
              Timetables, learning, attendance and campus communication, connected
              for everyone in your institution.
            </p>

            <ul className="mt-9 space-y-4">
              {benefits.map((benefit) => {
                const Icon = benefit.icon;
                return (
                  <li key={benefit.title} className="flex items-start gap-3.5">
                    <span className="grid size-10 shrink-0 place-items-center rounded-2xl border border-white/15 bg-white/10 text-[#9CC2FF] backdrop-blur">
                      <Icon className="size-[1.1rem]" />
                    </span>
                    <div>
                      <p className="font-heading text-sm font-semibold text-white">{benefit.title}</p>
                      <p className="mt-0.5 text-xs leading-relaxed text-white/58">{benefit.body}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          <p className="text-xs text-white/42">
            Orvia · Built for universities, polytechnics and colleges.
          </p>
        </div>
      </aside>

      {/* Form panel */}
      <div className="relative flex min-h-svh flex-col overflow-hidden">
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(160deg,#EEF5FF_0%,#F8FAFF_50%,#EAF2FF_100%)]" />
        <div aria-hidden className="orvia-grid-pattern pointer-events-none absolute inset-0 opacity-70" />
        <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 size-[24rem] rounded-full bg-[#2F6BFF]/12 blur-[90px]" />

        {/* Mobile photo banner */}
        <div className="relative z-10 px-4 pt-4 lg:hidden">
          <div className="relative h-44 overflow-hidden rounded-[1.5rem] bg-[#081327] text-white shadow-xl sm:h-52">
            <Image
              src={COVER_IMAGES.campusHall}
              alt="Columned university hall at golden hour"
              fill
              priority
              sizes="100vw"
              className="object-cover object-center"
            />
            <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-[#061025]/95 via-[#061025]/75 to-[#061025]/25" />
            <div className="relative flex h-full flex-col justify-between p-5">
              <Link href="/" className="flex w-fit items-center gap-2" aria-label={`${APP_NAME} home`}>
                <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-[#4A85FF] to-[#2153DA] text-white">
                  <GraduationCap className="size-4.5" />
                </span>
                <span className="orvia-wordmark text-lg font-bold">Orvia</span>
              </Link>
              <div>
                <p className="text-[0.6rem] font-bold uppercase tracking-[0.18em] text-white/65">One connected academic space</p>
                <p className="mt-1 font-heading text-2xl font-bold leading-tight tracking-[-0.035em]">
                  Make campus life work smarter.
                </p>
              </div>
            </div>
          </div>
        </div>

        <main className="relative z-10 flex flex-1 items-center justify-center px-4 py-8 sm:px-6 sm:py-10 lg:px-10 lg:py-12">
          <div className="w-full max-w-2xl">
            <div className="orvia-stagger">{children}</div>
            <p className="mt-8 flex items-center justify-center gap-2 text-center text-[0.68rem] font-medium text-muted-foreground">
              <span className="size-1.5 rounded-full bg-[#12B8A6]" />
              Secure sign-in · Role-based access · Institution data isolation
            </p>
          </div>
        </main>
      </div>
    </div>
  );
}
