"use client";

import Link from "next/link";
import { ArrowRight, GraduationCap } from "lucide-react";
import { Ring, buttonClass } from "@/components/kit";
import { Carousel } from "@/components/kit/carousel";
import { fmtDateTime, fmtHours, quizHref, trackHref, trackName } from "@/lib/format";
import type { TrackSummary } from "@/lib/types";
import { isLocked } from "@/components/tracks/topic-action";

function TrackCard({ t, onStudy, timerActive }: { t: TrackSummary; onStudy: (t: TrackSummary) => void; timerActive: boolean }) {
  const n = t.next;
  const locked = n ? isLocked(n.locked_until) : false;
  return (
    <article className="lift flex h-full min-h-[196px] flex-col gap-4 rounded-xl border border-border bg-card p-4">
      <div className="flex items-center gap-4">
        <Ring value={t.mastery} size={64} stroke={7} tone="ocean" label={`${trackName(t.track)} mastery`}>
          <span className="font-mono text-xs font-semibold tabular-nums">{Math.round(t.mastery)}%</span>
        </Ring>
        <div className="min-w-0">
          <Link href={trackHref(t.track)} className="block truncate text-[1.0625rem] font-semibold tracking-[-0.01em] transition-colors hover:text-ocean-deep">
            {trackName(t.track)}
          </Link>
          <div className="mt-0.5 text-xs text-muted-foreground">
            {t.passed}/{t.total} passed · {fmtHours(t.hours)}
          </div>
        </div>
      </div>
      <div className="min-w-0 text-sm">
        <div className="label-caps mb-1">Next topic</div>
        {!t.total ? (
          <span className="text-muted-foreground">No quiz banks yet</span>
        ) : !n ? (
          <span className="text-ocean-deep">Every topic passed</span>
        ) : (
          <span className="line-clamp-2 font-medium" title={n.title}>
            {n.title}
          </span>
        )}
        {n && locked && <div className="mt-0.5 text-xs text-muted-foreground">locked until {fmtDateTime(n.locked_until as string)}</div>}
      </div>
      <div className="mt-auto flex items-center gap-2">
        {n && !locked && (
          <Link href={quizHref(n.topic)} className={buttonClass("solid", "sm", "flex-1")} title={`Take the quiz: ${n.title}`}>
            Take quiz
          </Link>
        )}
        {n && !timerActive && (
          <button type="button" onClick={() => onStudy(t)} className={buttonClass("outline", "sm")} aria-label={`Study ${n.title}: fill in the session timer`}>
            Study
          </button>
        )}
        {!n && (
          <Link href={trackHref(t.track)} className={buttonClass("outline", "sm", "flex-1")}>
            Open track
          </Link>
        )}
      </div>
    </article>
  );
}

export function TracksOverview({
  tracks,
  onStudy,
  timerActive,
  className,
}: {
  tracks: TrackSummary[];
  onStudy: (t: TrackSummary) => void;
  timerActive: boolean;
  className?: string;
}) {
  const header = (
    <div className="flex items-center gap-2.5">
      <span className="grid size-7 place-items-center rounded-md bg-card text-foreground shadow-card">
        <GraduationCap className="size-4 text-ocean" />
      </span>
      <h2 className="label-caps text-foreground">Quiz tracks</h2>
      <span className="hidden text-sm text-muted-foreground sm:inline">Mastery counts passed quizzes only</span>
      <Link href="/tracks/" className="ml-2 inline-flex items-center gap-1 text-xs font-medium text-ocean-deep underline-offset-4 hover:underline">
        All tracks <ArrowRight className="size-3" />
      </Link>
    </div>
  );
  return (
    <Carousel label="Quiz tracks" header={header} className={className} slideClassName="basis-[78%] sm:basis-[42%] lg:basis-[30%] 2xl:basis-[23%]">
      {tracks.map((t) => (
        <TrackCard key={t.track} t={t} onStudy={onStudy} timerActive={timerActive} />
      ))}
    </Carousel>
  );
}
