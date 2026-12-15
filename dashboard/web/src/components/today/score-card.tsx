"use client";

import { format, parseISO } from "date-fns";
import { TrendingDown, TrendingUp, Trophy } from "lucide-react";
import { Bar, Chip, CountUp, Panel, PanelHeader, Sparkbars } from "@/components/kit";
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
  const first = score.weeks[0];
  const tracks = [...score.by_track].sort((a, b) => b.points - a.points).slice(0, 4);
  const peak = Math.max(1, ...tracks.map((t) => t.points));
  const ratios = assisted.filter((a) => a.done > 0);
  const delta = score.week - score.last_week;
  const up = delta >= 0;

  return (
    <Panel className={cn("flex flex-col", className)} href="/rewards/">
      <PanelHeader
        label="Score"
        icon={<Trophy className="size-4 text-cherry" />}
        actions={
          <Chip tone={up ? "ocean" : "neutral"} icon={up ? <TrendingUp className="size-3" /> : <TrendingDown className="size-3" />}>
            {up ? "+" : ""}
            {delta} vs last week
          </Chip>
        }
      />
      <div className="flex items-end justify-between gap-4">
        <div className="flex items-baseline gap-1.5">
          <CountUp value={score.week} className="numeral text-6xl" />
          <span className="text-sm font-medium text-muted-foreground">
            this week
            <span className="block text-xs font-normal">{score.total} total</span>
          </span>
        </div>
        <div className="w-[46%]">
          <Sparkbars values={score.weeks.map((w) => w.points)} tone="cherry" label={`Points by week: ${score.weeks.map((w) => w.points).join(", ")}`} className="h-14" />
          {first && (
            <div className="mt-1 flex justify-between font-mono text-[0.5625rem] text-muted-foreground">
              <span>{format(parseISO(first.week_start), "d MMM")}</span>
              <span>now</span>
            </div>
          )}
        </div>
      </div>

      {tracks.length > 0 ? (
        <ul className="mt-5 flex flex-col gap-2.5">
          {tracks.map((t) => (
            <li key={t.track} className="grid grid-cols-[6.5rem_1fr_2.5rem] items-center gap-3 text-xs">
              <span className="truncate text-muted-foreground">{trackName(t.track)}</span>
              <Bar value={t.points} max={peak} tone="cherry" label={`${trackName(t.track)} points`} />
              <span className="text-right font-mono font-medium tabular-nums">{t.points}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-5 text-sm text-muted-foreground">No track points this week yet. Finish an item to put a bar here.</p>
      )}

      {ratios.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-1.5">
          {ratios.slice(0, 4).map((a) => (
            <Chip key={a.track} title={`${a.done - a.assisted} of ${a.done} unassisted`}>
              {trackName(a.track)} {a.unassisted_pct}% solo
            </Chip>
          ))}
        </div>
      )}
    </Panel>
  );
}
