"use client";

import { PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart } from "recharts";
import { ChartContainer, ChartTooltip } from "@/components/ui/chart";
import { GRAPHITE, OCEAN, enter } from "@/components/charts/theme";
import { ChartTip, TipRow } from "@/components/charts/tip";
import { Bar } from "@/components/kit";
import { fmtPct, trackName } from "@/lib/format";
import type { Analytics } from "@/lib/types";

type Row = Analytics["radar"][number] & { name: string };

function RadarTip({ active, payload }: { active?: boolean; payload?: ReadonlyArray<{ payload?: Row }> }) {
  const r = payload?.[0]?.payload;
  if (!active || !r) return null;
  return (
    <ChartTip title={r.name}>
      <TipRow label={`${r.passed} of ${r.total} passed`} value={fmtPct(r.mastery)} color={OCEAN} />
    </ChartTip>
  );
}

export function SkillRadar({ radar }: { radar: Analytics["radar"] }) {
  const data: Row[] = radar.map((r) => ({ ...r, name: trackName(r.track) }));
  return (
    <div className="flex flex-col gap-4">
      <ChartContainer config={{ mastery: { label: "Mastery", color: OCEAN } }} className="aspect-auto h-60 w-full">
        <RadarChart data={data} outerRadius="70%" accessibilityLayer>
          <PolarGrid stroke="var(--mist)" />
          <PolarAngleAxis dataKey="name" tick={{ fontSize: 11, fill: GRAPHITE }} />
          <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} tickCount={5} />
          <ChartTooltip content={<RadarTip />} />
          <Radar
            dataKey="mastery"
            stroke={OCEAN}
            strokeWidth={2}
            fill={OCEAN}
            fillOpacity={0.14}
            {...enter}
            dot={{ r: 3, fill: OCEAN, stroke: "#ffffff", strokeWidth: 1.5 }}
          />
        </RadarChart>
      </ChartContainer>
      <ul className="grid min-w-0 grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
        {data.map((r) => (
          <li key={r.track} className="min-w-0">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="truncate font-medium">{r.name}</span>
              <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                {r.passed}/{r.total} · <span className="font-mono font-semibold text-foreground">{fmtPct(r.mastery)}</span>
              </span>
            </div>
            <Bar value={r.mastery} tone="ocean" className="mt-1.5" label={`${r.name} mastery`} />
          </li>
        ))}
      </ul>
    </div>
  );
}
