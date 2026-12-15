"use client";

import { useCallback, useEffect, useState } from "react";
import useEmblaCarousel from "embla-carousel-react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export function Carousel({
  children,
  label,
  header,
  className,
  slideClassName = "basis-[85%] sm:basis-[46%] xl:basis-[31%]",
}: {
  children: React.ReactNode[];
  label: string;
  header?: React.ReactNode;
  className?: string;
  slideClassName?: string;
}) {
  const [ref, api] = useEmblaCarousel({ align: "start", dragFree: true, containScroll: "trimSnaps" });
  const [prev, setPrev] = useState(false);
  const [next, setNext] = useState(false);
  const [progress, setProgress] = useState(0);

  const sync = useCallback(() => {
    if (!api) return;
    setPrev(api.canScrollPrev());
    setNext(api.canScrollNext());
    setProgress(Math.max(0, Math.min(1, api.scrollProgress())));
  }, [api]);

  useEffect(() => {
    if (!api) return;
    const frame = requestAnimationFrame(sync);
    api.on("select", sync).on("scroll", sync).on("reInit", sync);
    return () => {
      cancelAnimationFrame(frame);
      api.off("select", sync).off("scroll", sync).off("reInit", sync);
    };
  }, [api, sync]);

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      api?.scrollPrev();
    }
    if (e.key === "ArrowRight") {
      e.preventDefault();
      api?.scrollNext();
    }
  };

  const arrow =
    "grid size-8 place-items-center rounded-full border border-border bg-card text-foreground transition-colors hover:border-foreground disabled:opacity-30 disabled:hover:border-border";

  return (
    <section aria-roledescription="carousel" aria-label={label} className={cn("min-w-0", className)}>
      <div className="mb-4 flex items-center justify-between gap-4">
        <div className="min-w-0">{header}</div>
        <div className="flex shrink-0 items-center gap-3">
          <div aria-hidden className="hidden h-1 w-16 overflow-hidden rounded-full bg-mist sm:block">
            <div className="h-full rounded-full bg-foreground transition-[width] duration-200" style={{ width: `${Math.max(12, progress * 100)}%` }} />
          </div>
          <button type="button" aria-label="Previous" disabled={!prev} onClick={() => api?.scrollPrev()} className={arrow}>
            <ChevronLeft className="size-4" />
          </button>
          <button type="button" aria-label="Next" disabled={!next} onClick={() => api?.scrollNext()} className={arrow}>
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>
      <div ref={ref} className="-mx-1 -my-3 overflow-hidden px-1 py-3" tabIndex={0} onKeyDown={onKey}>
        <div className="flex gap-4">
          {children.map((slide, i) => (
            <div key={i} role="group" aria-roledescription="slide" className={cn("min-w-0 shrink-0 grow-0", slideClassName)}>
              {slide}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
