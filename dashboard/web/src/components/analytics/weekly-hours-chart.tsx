"use client";

import { Bar, BarChart, BarStack, CartesianGrid, LabelList, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, type ChartConfig } from "@/components/ui/chart";
import { BAR_RADIUS, INK, TRACK_COLORS, axis, cursorFill, enter, grid } from "@/components/charts/theme";
import { ChartTip, Legend, TipRow } from "@/components/charts/tip";
import { TRACKS, fmtHours, fmtShortDate, trackName } from "@/lib/format";
import type { Analytics, TrackId } from "@/lib/types";

type Row = { label: string; week: string; total: number; totalLabel: string } & Partial<Record<TrackId, number>>;

function WeekTip({ active, payload, used }: { active?: boolean; payload?: ReadonlyArray<{ payload?: Row }>; used: TrackId[] }) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  const items = used.filter((t) => (row[t] ?? 0) > 0).reverse();
  return (
    <ChartTip title={`Week of ${fmtShortDate(row.week)}`}>
      {items.map((t) => (
        <TipRow key={t} label={trackName(t)} color={TRACK_COLORS[t]} value={fmtHours(row[t] ?? 0)} />
      ))}
      <TipRow label="Total" value={fmtHours(row.total)} strong />
    </ChartTip>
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
  const config: ChartConfig = Object.fromEntries(used.map((id) => [id, { label: trackName(id), color: TRACK_COLORS[id] }]));

  return (
    <div>
      <ChartContainer config={config} className="aspect-auto h-64 w-full">
        <BarChart data={data} margin={{ top: 20, right: 0, left: 0, bottom: 0 }} accessibilityLayer>
          <CartesianGrid {...grid} />
          <XAxis dataKey="label" {...axis} interval="preserveStartEnd" minTickGap={16} />
          <YAxis {...axis} width={36} tickFormatter={(v: number) => `${v}h`} allowDecimals={false} />
          <ChartTooltip cursor={cursorFill} content={<WeekTip used={used} />} />
          <BarStack stackId="hours" radius={BAR_RADIUS}>
            {used.map((id, i) => (
              <Bar key={id} dataKey={id} fill={TRACK_COLORS[id]} stroke="#ffffff" strokeWidth={1} maxBarSize={44} {...enter}>
                {i === used.length - 1 && <LabelList dataKey="totalLabel" position="top" fontSize={11} fill={INK} className="tabular-nums" />}
              </Bar>
            ))}
          </BarStack>
        </BarChart>
      </ChartContainer>
      <Legend
        className="mt-4"
        label="Tracks, bottom of stack first"
        items={used.map((id) => ({ label: trackName(id), color: TRACK_COLORS[id] }))}
      />
    </div>
  );
}
