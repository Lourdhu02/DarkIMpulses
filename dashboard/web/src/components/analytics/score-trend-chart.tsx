"use client";

import { CartesianGrid, Line, LineChart, ReferenceLine, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip } from "@/components/ui/chart";
import { INK, STEEL, axis, grid } from "@/components/charts/theme";
import { fmtDateTime, fmtShortDate, trackName } from "@/lib/format";
import type { Analytics } from "@/lib/types";
import { TipBox } from "./parts";

type Point = Analytics["trend"][number] & { i: number };

export function typicalPassMark(points: Analytics["trend"]) {
  const passed = points.filter((p) => p.passed).map((p) => p.score);
  const lowestPass = passed.length ? Math.floor(Math.min(...passed)) : null;
  return lowestPass !== null && lowestPass < 80 ? lowestPass : 80;
}

function TrendTip({ active, payload }: { active?: boolean; payload?: ReadonlyArray<{ payload?: Point }> }) {
  const p = payload?.[0]?.payload;
  if (!active || !p) return null;
  return (
    <TipBox>
      <div className="font-semibold">{p.title}</div>
      <div className="text-muted-foreground">
        {trackName(p.track)} · {fmtDateTime(p.finished)}
      </div>
      <div className="flex justify-between gap-4">
        <span>{p.passed ? "Passed" : "Failed"}</span>
        <span className="font-mono tabular-nums">{Math.round(p.score)}%</span>
      </div>
    </TipBox>
  );
}

function Dot({ cx, cy, payload, r = 3.5 }: { cx?: number; cy?: number; payload?: Point; r?: number }) {
  if (cx === undefined || cy === undefined || !payload) return null;
  return <circle cx={cx} cy={cy} r={r} fill={payload.passed ? INK : "#ffffff"} stroke={INK} strokeWidth={1.5} />;
}

export function ScoreTrendChart({ trend, passMark }: { trend: Analytics["trend"]; passMark: number }) {
  const data: Point[] = trend.map((p, i) => ({ ...p, i: i + 1 }));
  return (
    <div>
      <ChartContainer config={{ score: { label: "Score", color: INK } }} className="aspect-auto h-72 w-full">
        <LineChart data={data} margin={{ top: 12, right: 12, left: 0, bottom: 0 }} accessibilityLayer>
          <CartesianGrid {...grid} />
          <XAxis
            dataKey="i"
            {...axis}
            interval="preserveStartEnd"
            minTickGap={28}
            tickFormatter={(i: number) => (data[i - 1] ? fmtShortDate(data[i - 1].finished) : "")}
          />
          <YAxis {...axis} width={36} domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tickFormatter={(v: number) => `${v}%`} />
          <ReferenceLine
            y={passMark}
            stroke={STEEL}
            strokeDasharray="4 4"
            label={{ value: `Pass ${passMark}%`, position: "insideBottomLeft", fontSize: 11, fill: "#6b6b6b" }}
          />
          <ChartTooltip cursor={{ stroke: "#bdbdbd" }} content={<TrendTip />} />
          <Line
            dataKey="score"
            stroke={INK}
            strokeWidth={1.5}
            isAnimationActive={false}
            dot={(props) => <Dot key={props.index} cx={props.cx} cy={props.cy} payload={props.payload as Point} />}
            activeDot={(props: { cx?: number; cy?: number; payload?: Point; index?: number }) => (
              <Dot key={`a${props.index}`} cx={props.cx} cy={props.cy} payload={props.payload} r={5} />
            )}
          />
        </LineChart>
      </ChartContainer>
      <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground">
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="inline-block h-2.5 w-2.5 rounded-full border-[1.5px] border-foreground bg-foreground" />
          Passed
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="inline-block h-2.5 w-2.5 rounded-full border-[1.5px] border-foreground bg-background" />
          Failed
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="inline-block w-4 border-t border-dashed border-[var(--steel)]" />
          Typical pass mark
        </li>
      </ul>
    </div>
  );
}
