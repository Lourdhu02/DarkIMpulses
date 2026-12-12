"use client";

import { Bar, BarChart, CartesianGrid, LabelList, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, type ChartConfig } from "@/components/ui/chart";
import { axis, grid } from "@/components/charts/theme";
import { TRACKS, TRACK_SHADES, fmtHours, fmtShortDate } from "@/lib/format";
import type { Analytics, TrackId } from "@/lib/types";
import { Swatch, TipBox } from "./parts";

type Row = { label: string; week: string; total: number; totalLabel: string } & Partial<Record<TrackId, number>>;

function WeekTip({ active, payload, used }: { active?: boolean; payload?: ReadonlyArray<{ payload?: Row }>; used: TrackId[] }) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  const items = used.filter((t) => (row[t] ?? 0) > 0).reverse();
  return (
    <TipBox>
      <div className="font-semibold">Week of {fmtShortDate(row.week)}</div>
      {items.map((t) => (
        <div key={t} className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <Swatch color={TRACK_SHADES[t]} />
            {TRACKS.find((x) => x.id === t)?.name}
          </span>
          <span className="font-mono tabular-nums">{fmtHours(row[t] ?? 0)}</span>
        </div>
      ))}
      <div className="mt-1 flex justify-between gap-4 border-t border-border pt-1 font-medium">
        <span>Total</span>
        <span className="font-mono tabular-nums">{fmtHours(row.total)}</span>
      </div>
    </TipBox>
  );
}

export function WeeklyHoursChart({ weeks }: { weeks: Analytics["weeks"] }) {
  const used = TRACKS.filter((t) => weeks.some((w) => (w.hours[t.id] ?? 0) > 0)).map((t) => t.id);
  const data: Row[] = weeks.map((w) => {
    const total = Object.values(w.hours).reduce((a, b) => a + b, 0);
    return {
      week: w.week_start,
      label: fmtShortDate(w.week_start),
      total,
      totalLabel: total > 0 ? total.toFixed(1) : "",
      ...w.hours,
    };
  });
  const config: ChartConfig = Object.fromEntries(
    used.map((id) => [id, { label: TRACKS.find((t) => t.id === id)?.name, color: TRACK_SHADES[id] }]),
  );

  return (
    <div>
      <ChartContainer config={config} className="aspect-auto h-72 w-full">
        <BarChart data={data} margin={{ top: 20, right: 0, left: 0, bottom: 0 }} accessibilityLayer>
          <CartesianGrid {...grid} />
          <XAxis dataKey="label" {...axis} interval="preserveStartEnd" minTickGap={16} />
          <YAxis {...axis} width={36} tickFormatter={(v: number) => `${v}h`} allowDecimals={false} />
          <ChartTooltip cursor={{ fill: "var(--paper)" }} content={<WeekTip used={used} />} />
          {used.map((id, i) => (
            <Bar key={id} dataKey={id} stackId="hours" fill={TRACK_SHADES[id]} stroke="#ffffff" strokeWidth={0.5} isAnimationActive={false}>
              {i === used.length - 1 && (
                <LabelList dataKey="totalLabel" position="top" fontSize={11} fill="#0a0a0a" className="tabular-nums" />
              )}
            </Bar>
          ))}
        </BarChart>
      </ChartContainer>
      <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground" aria-label="Tracks, bottom of stack first">
        <li className="label-caps">Bottom to top</li>
        {used.map((id) => (
          <li key={id} className="flex items-center gap-1.5">
            <Swatch color={TRACK_SHADES[id]} />
            {TRACKS.find((t) => t.id === id)?.name}
          </li>
        ))}
      </ul>
    </div>
  );
}
