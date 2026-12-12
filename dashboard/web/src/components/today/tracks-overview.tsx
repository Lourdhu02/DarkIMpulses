"use client";

import Link from "next/link";
import { Meter, Section, SegmentMeter } from "@/components/swiss";
import { fmtDateTime, fmtHours, pad, quizHref, trackHref, trackName } from "@/lib/format";
import type { TrackSummary } from "@/lib/types";
import { isLocked } from "@/components/tracks/topic-action";

export function TracksOverview({
  tracks,
  onStudy,
  timerActive,
}: {
  tracks: TrackSummary[];
  onStudy: (t: TrackSummary) => void;
  timerActive: boolean;
}) {
  return (
    <Section
      label="Tracks"
      title="Mastery counts passed quizzes only"
      className="col-span-12"
      actions={
        <Link href="/tracks/" className="text-sm font-medium underline-offset-4 hover:underline">
          All tracks →
        </Link>
      }
    >
      <div className="hidden grid-cols-[2.5rem_minmax(8rem,1.2fr)_minmax(8rem,1.4fr)_4.5rem_4.5rem_minmax(12rem,2fr)] gap-x-6 border-b border-foreground pb-2 md:grid">
        <span className="label-caps">#</span>
        <span className="label-caps">Track</span>
        <span className="label-caps">Mastery</span>
        <span className="label-caps text-right">Passed</span>
        <span className="label-caps text-right">Hours</span>
        <span className="label-caps">Next topic</span>
      </div>
      <ul>
        {tracks.map((t, i) => {
          const n = t.next;
          return (
            <li
              key={t.track}
              className="group relative grid grid-cols-[2.5rem_1fr_auto] items-center gap-x-6 gap-y-2 border-b border-border py-3 transition-colors hover:bg-[var(--paper)] md:grid-cols-[2.5rem_minmax(8rem,1.2fr)_minmax(8rem,1.4fr)_4.5rem_4.5rem_minmax(12rem,2fr)]"
            >
              <span className="font-mono text-xs text-muted-foreground group-hover:text-foreground">{pad(i + 1)}</span>
              <Link
                href={trackHref(t.track)}
                className="font-semibold tracking-[-0.01em] after:absolute after:inset-0 group-hover:underline group-hover:underline-offset-4"
              >
                {trackName(t.track)}
              </Link>
              <div className="col-start-2 col-end-4 flex items-center gap-3 md:col-auto">
                {t.total > 0 && t.total <= 40 ? (
                  <SegmentMeter done={t.passed} total={t.total} />
                ) : (
                  <Meter value={t.mastery} thick />
                )}
                <span className="w-12 shrink-0 text-right font-mono text-xs tabular-nums">{Math.round(t.mastery)}%</span>
              </div>
              <span className="row-start-1 col-start-3 text-right text-sm tabular-nums md:col-auto md:row-auto">
                {t.passed}/{t.total}
              </span>
              <span className="hidden text-right text-sm tabular-nums md:block">{fmtHours(t.hours)}</span>
              <div className="relative z-10 col-start-2 col-end-4 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-sm md:col-auto">
                {!t.total ? (
                  <span className="text-muted-foreground">No quiz banks yet</span>
                ) : !n ? (
                  <span className="text-muted-foreground">Every topic passed</span>
                ) : (
                  <>
                    {isLocked(n.locked_until) ? (
                      <span className="min-w-0 truncate text-muted-foreground" title={n.title}>
                        {n.title}
                        <span className="ml-2 text-xs">locked until {fmtDateTime(n.locked_until as string)}</span>
                      </span>
                    ) : (
                      <Link
                        href={quizHref(n.topic)}
                        className="min-w-0 truncate underline decoration-[var(--ash)] underline-offset-4 hover:decoration-foreground"
                        title={`Take the quiz: ${n.title}`}
                      >
                        {n.title}
                      </Link>
                    )}
                    {!timerActive && (
                      <button
                        type="button"
                        onClick={() => onStudy(t)}
                        className="text-xs font-semibold uppercase tracking-[0.06em] text-muted-foreground hover:text-foreground"
                        aria-label={`Study ${n.title}: fill in the session timer`}
                      >
                        Study
                      </button>
                    )}
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}
