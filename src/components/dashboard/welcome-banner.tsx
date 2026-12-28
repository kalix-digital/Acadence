import Link from "next/link";
import Image from "next/image";
import { ArrowRight, CalendarCheck2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SAMPLE_TERM } from "@/config/site";
import { COVER_IMAGES } from "@/config/visuals";
import { bannerStats } from "@/data/dashboard";

export function WelcomeBanner({
  name,
  institutionName,
}: {
  name: string;
  institutionName: string;
}) {
  const firstName = name.split(" ").filter(Boolean).slice(-1)[0] ?? name;

  return (
    <div className="relative h-full min-h-[15rem] overflow-hidden rounded-2xl bg-[#0A1630] p-5 text-white shadow-[0_24px_60px_-38px_rgba(10,22,48,0.85)] sm:p-6">
      <Image
        src={COVER_IMAGES.heroCampus}
        alt=""
        fill
        sizes="(min-width: 1280px) 40vw, 100vw"
        className="object-cover object-center"
      />
      <div aria-hidden className="absolute inset-0 bg-gradient-to-br from-[#071229]/96 via-[#0A1C40]/88 to-[#0B2B68]/60" />
      <div aria-hidden className="pointer-events-none absolute -right-10 -top-14 size-48 rounded-full bg-[#4A85FF]/25 blur-3xl" />

      <div className="relative flex h-full flex-col">
        <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-white/85 backdrop-blur">
          <Sparkles className="size-3 text-[#8DB7FF]" />
          {SAMPLE_TERM}
        </span>

        <h1 className="mt-3 font-heading text-[1.45rem] font-semibold leading-[1.12] tracking-[-0.03em] sm:text-[1.65rem]">
          Welcome back, {firstName}
        </h1>
        <p className="mt-1.5 max-w-sm text-[0.82rem] leading-relaxed text-white/72">
          {institutionName}. Scheduling foundation is in place; live semester data
          arrives with the scheduling modules.
        </p>

        <dl className="mt-5 grid grid-cols-3 gap-3 border-t border-white/15 pt-4">
          {bannerStats.map((stat) => (
            <div key={stat.label}>
              <dt className="text-[0.6rem] uppercase tracking-[0.12em] text-white/55">
                {stat.label}
              </dt>
              <dd className="mt-0.5 font-heading text-lg font-semibold tabular-nums">{stat.value}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-auto flex flex-wrap items-center gap-2 pt-5">
          <Button
            asChild
            size="sm"
            className="rounded-xl bg-white text-[#15336F] hover:bg-white/90"
          >
            <Link href="#conflicts">
              Review conflicts
              <ArrowRight />
            </Link>
          </Button>
          <Button
            asChild
            size="sm"
            variant="ghost"
            className="rounded-xl border border-white/15 bg-white/8 text-white hover:bg-white/15 hover:text-white"
          >
            <Link href="#timetable-activity">
              <CalendarCheck2 />
              Timetable activity
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
