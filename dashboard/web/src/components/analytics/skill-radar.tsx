"use client";

import { PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart } from "recharts";
import { ChartContainer, ChartTooltip } from "@/components/ui/chart";
import { INK, MIST } from "@/components/charts/theme";
import { Meter } from "@/components/swiss";
import { fmtPct, trackName } from "@/lib/format";
import type { Analytics } from "@/lib/types";
import { TipBox, numClass, tdClass, thClass } from "./parts";

type Row = Analytics["radar"][number] & { name: string };

function RadarTip({ active, payload }: { active?: boolean; payload?: ReadonlyArray<{ payload?: Row }> }) {
  const r = payload?.[0]?.payload;
  if (!active || !r) return null;
  return (
    <TipBox>
      <div className="font-semibold">{r.name}</div>
      <div className="flex justify-between gap-4">
        <span className="text-muted-foreground">
          {r.passed} of {r.total} passed
        </span>
        <span className="font-mono tabular-nums">{fmtPct(r.mastery)}</span>
      </div>
    </TipBox>
  );
}

export function SkillRadar({ radar }: { radar: Analytics["radar"] }) {
  const data: Row[] = radar.map((r) => ({ ...r, name: trackName(r.track) }));
  return (
    <div className="grid grid-cols-12 gap-x-6 gap-y-8">
      <div className="col-span-12 lg:col-span-6">
        <ChartContainer config={{ mastery: { label: "Mastery", color: INK } }} className="mx-auto aspect-square max-h-80 w-full">
          <RadarChart data={data} outerRadius="72%" accessibilityLayer>
            <PolarGrid stroke={MIST} />
            <PolarAngleAxis dataKey="name" tick={{ fontSize: 11, fill: "#4a4a4a" }} />
            <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} tickCount={5} />
            <ChartTooltip content={<RadarTip />} />
            <Radar
              dataKey="mastery"
              stroke={INK}
              strokeWidth={1.5}
              fill={INK}
              fillOpacity={0.08}
              isAnimationActive={false}
              dot={{ r: 2.5, fill: INK, strokeWidth: 0 }}
            />
          </RadarChart>
        </ChartContainer>
      </div>
      <div className="col-span-12 overflow-x-auto lg:col-span-6">
        <table className="w-full min-w-[22rem] text-sm">
          <thead>
            <tr>
              <th scope="col" className={thClass}>Track</th>
              <th scope="col" className={`${thClass} ${numClass}`}>Passed</th>
              <th scope="col" className={`${thClass} w-1/3`}>Mastery</th>
            </tr>
          </thead>
          <tbody>
            {data.map((r) => (
              <tr key={r.track}>
                <td className={tdClass}>{r.name}</td>
                <td className={`${tdClass} ${numClass}`}>
                  {r.passed}/{r.total}
                </td>
                <td className={tdClass}>
                  <div className="flex items-center gap-3">
                    <Meter value={r.mastery} className="flex-1" />
                    <span className="w-12 text-right font-mono text-xs tabular-nums">{fmtPct(r.mastery)}</span>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
