"use client";

import { format, parseISO } from "date-fns";
import { Section } from "@/components/swiss";
import { trackName } from "@/lib/format";
import type { AssistedRatio, ScoreState } from "@/lib/types";
import { cn } from "@/lib/utils";

export function ScoreCard({
  score,
  assisted,
  className,
}: {
  score: ScoreState;
  assisted: AssistedRatio[];
  className?: string;
}) {
  const peak = Math.max(1, ...score.weeks.map((w) => w.points));
  const first = score.weeks[0];
  const tracks = [...score.by_track].sort((a, b) => b.points - a.points);
  const ratios = assisted.filter((a) => a.done > 0);

  return (
    <Section label="Score" title={`${score.total} total`} className={cn("flex flex-col gap-6", className)}>
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <div className="flex items-baseline gap-1.5">
          <span className="numeral text-5xl">{score.week}</span>
          <span className="text-sm font-medium text-muted-foreground">this week</span>
        </div>
        <span className="text-sm text-muted-foreground">last week {score.last_week}</span>
      </div>

      <div className="flex flex-col gap-2">
        <div
          role="img"
          aria-label={`Points by week: ${score.weeks.map((w) => w.points).join(", ")}`}
          className="flex h-16 items-end gap-1 border-b border-foreground"
        >
          {score.weeks.map((w, i) => (
            <div
              key={w.week_start}
              title={`${format(parseISO(w.week_start), "d MMM")}: ${w.points}`}
              className={cn("flex-1", i === score.weeks.length - 1 ? "bg-foreground" : "bg-[var(--ash)]")}
              style={{ height: `${Math.max(2, Math.round((100 * w.points) / peak))}%` }}
            />
          ))}
        </div>
        {first && (
          <div className="flex justify-between font-mono text-[0.625rem] text-muted-foreground">
            <span>{format(parseISO(first.week_start), "d MMM")}</span>
            <span>this week</span>
          </div>
        )}
      </div>

      {tracks.length > 0 && (
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
          {tracks.map((t) => (
            <div key={t.track} className="contents">
              <dt className="text-muted-foreground">{trackName(t.track)}</dt>
              <dd className="text-right font-medium tabular-nums">{t.points}</dd>
            </div>
          ))}
        </dl>
      )}

      {ratios.length > 0 && (
        <ul className="flex flex-col gap-1 text-xs text-muted-foreground">
          {ratios.map((a) => (
            <li key={a.track}>
              {trackName(a.track)} {a.unassisted_pct}% unassisted ({a.done - a.assisted} of {a.done})
            </li>
          ))}
        </ul>
      )}

      <p className="text-xs text-muted-foreground">
        Points come from difficulty, unassisted recall and review step. Nothing else.
      </p>
    </Section>
  );
}
