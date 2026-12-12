"use client";

import { useMemo } from "react";
import { addDays, format, startOfDay } from "date-fns";
import { Bar, CartesianGrid, Cell, ComposedChart, Line, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { CalendarHeatmap } from "@/components/charts/calendar-heatmap";
import { ASH, INK, axis, grid } from "@/components/charts/theme";
import { LoadingBlock, Section } from "@/components/swiss";
import { fmtMinutes } from "@/lib/format";
import { useSettings } from "@/lib/queries";

const config = { minutes: { label: "Minutes", color: INK }, target: { label: "Target", color: INK } } satisfies ChartConfig;

export function StudyHeatmap({ days, target, loading }: { days: Record<string, number>; target: number; loading: boolean }) {
  const { total, active } = useMemo(() => {
    const cutoff = format(addDays(new Date(), -26 * 7), "yyyy-MM-dd");
    const recent = Object.entries(days).filter(([k]) => k >= cutoff);
    return { total: recent.reduce((s, [, m]) => s + m, 0), active: recent.filter(([, m]) => m > 0).length };
  }, [days]);

  return (
    <Section label="Study calendar" title="Last 26 weeks" className="col-span-12">
      {loading ? (
        <LoadingBlock rows={2} />
      ) : (
        <>
          <p className="mb-6 text-sm text-muted-foreground">
            {active
              ? `${fmtMinutes(total)} across ${active} active day${active === 1 ? "" : "s"}.`
              : "No study logged in the last 26 weeks yet."}
          </p>
          <CalendarHeatmap days={days} weeks={26} target={target} />
        </>
      )}
    </Section>
  );
}

export function FortnightChart({ days, target, loading }: { days: Record<string, number>; target: number; loading: boolean }) {
  const settings = useSettings().data;
  const data = useMemo(() => {
    const today = startOfDay(new Date());
    return Array.from({ length: 14 }, (_, i) => {
      const d = addDays(today, i - 13);
      const key = format(d, "yyyy-MM-dd");
      const weekend = d.getDay() === 0 || d.getDay() === 6;
      const goal = settings ? (weekend ? settings.target_weekend_min : settings.target_weekday_min) : target;
      return { key, label: format(d, "EEE d"), minutes: Math.round(days[key] ?? 0), target: goal };
    });
  }, [days, settings, target]);

  const met = data.filter((d) => d.minutes >= d.target).length;
  const avg = data.reduce((s, d) => s + d.minutes, 0) / data.length;

  return (
    <Section label="Last 14 days" title="Minutes per day" className="col-span-12">
      {loading ? (
        <LoadingBlock rows={4} />
      ) : (
        <>
          <p className="mb-6 text-sm text-muted-foreground">
            Target met on {met} of 14 days, averaging {fmtMinutes(avg)} a day.
          </p>
          <ChartContainer config={config} className="aspect-auto h-[220px] w-full">
            <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -16 }}>
              <CartesianGrid {...grid} />
              <XAxis dataKey="label" {...axis} interval="preserveStartEnd" minTickGap={12} />
              <YAxis {...axis} width={44} allowDecimals={false} />
              <ChartTooltip
                cursor={{ fill: "var(--paper)" }}
                content={
                  <ChartTooltipContent
                    className="rounded-none border-foreground shadow-none"
                    hideIndicator
                    formatter={(value, name) => (
                      <span className="flex w-full justify-between gap-4">
                        <span className="text-muted-foreground">{name === "target" ? "Target" : "Studied"}</span>
                        <span className="font-mono tabular-nums">{fmtMinutes(Number(value))}</span>
                      </span>
                    )}
                  />
                }
              />
              <Bar dataKey="minutes" maxBarSize={28} isAnimationActive={false}>
                {data.map((d) => (
                  <Cell key={d.key} fill={d.minutes >= d.target ? INK : ASH} />
                ))}
              </Bar>
              <Line
                dataKey="target"
                type="step"
                stroke={INK}
                strokeDasharray="4 4"
                strokeWidth={1}
                dot={false}
                activeDot={false}
                isAnimationActive={false}
              />
            </ComposedChart>
          </ChartContainer>
          <div className="mt-3 flex items-center gap-4 text-[0.6875rem] text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5" style={{ background: INK }} /> Target met
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5" style={{ background: ASH }} /> Below target
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-4 border-t border-dashed border-foreground" /> Daily target
            </span>
          </div>
        </>
      )}
    </Section>
  );
}
