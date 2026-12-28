"use client";

import Image from "next/image";
import { usePathname } from "next/navigation";
import { Sparkles } from "lucide-react";
import { coverForPath, sectionLabelForPath } from "@/config/visuals";

export function PageCover() {
  const pathname = usePathname();
  const cover = coverForPath(pathname);

  if (!cover) return null;

  return (
    <section
      aria-label="Page highlight"
      className="orvia-stagger relative mb-5 h-44 overflow-hidden rounded-[1.4rem] bg-[#0A1630] text-white shadow-[0_24px_60px_-38px_rgba(10,22,48,0.85)] sm:h-48 lg:h-52"
    >
      <Image
        src={cover.image}
        alt=""
        fill
        sizes="(min-width: 1024px) calc(100vw - 340px), 100vw"
        className="object-cover object-center transition-transform duration-700 ease-out motion-reduce:transition-none sm:hover:scale-[1.03]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#071229]/95 via-[#071229]/75 to-[#071229]/10"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#071229]/45 via-transparent to-transparent"
      />

      <div className="relative z-10 flex h-full max-w-2xl flex-col justify-end px-5 pb-5 sm:px-7 sm:pb-6 lg:px-8">
        <p className="flex items-center gap-2 text-[0.65rem] font-bold uppercase tracking-[0.2em] text-white/70">
          <Sparkles className="size-3 text-[#7FB2FF]" />
          {sectionLabelForPath(pathname)}
        </p>
        <p className="mt-2 font-heading text-[1.35rem] font-semibold leading-[1.12] tracking-[-0.03em] text-white sm:text-[1.65rem] lg:text-[1.8rem]">
          {cover.title}
        </p>
        <p className="mt-1.5 max-w-xl text-xs leading-relaxed text-white/78 sm:text-[0.82rem]">
          {cover.description}
        </p>
      </div>

      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[1.4rem] ring-1 ring-inset ring-white/15"
      />
    </section>
  );
}
