"use client";

import { CartesianGrid, Line, LineChart, ReferenceLine, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip } from "@/components/ui/chart";
import { CHERRY, MUTED, OCEAN, STEEL, axis, cursorLine, enter, grid } from "@/components/charts/theme";
import { ChartTip, Legend, TipRow } from "@/components/charts/tip";
import { fmtDateTime, fmtShortDate, trackName } from "@/lib/format";
import type { Analytics } from "@/lib/types";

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
    <ChartTip title={p.title} meta={`${trackName(p.track)} · ${fmtDateTime(p.finished)}`}>
      <TipRow
        label={
          <span className={p.passed ? "font-medium text-ocean-deep" : "font-medium text-cherry-deep"}>
            <span aria-hidden className="font-mono">
              {p.passed ? "■" : "×"}
            </span>{" "}
            {p.passed ? "Passed" : "Failed"}
          </span>
        }
        value={`${Math.round(p.score)}%`}
      />
    </ChartTip>
  );
}

function Dot({ cx, cy, payload, r = 4 }: { cx?: number; cy?: number; payload?: Point; r?: number }) {
  if (cx === undefined || cy === undefined || !payload) return null;
  return payload.passed ? (
    <circle cx={cx} cy={cy} r={r} fill={OCEAN} stroke="#ffffff" strokeWidth={2} />
  ) : (
    <circle cx={cx} cy={cy} r={r} fill="#ffffff" stroke={CHERRY} strokeWidth={2} />
  );
}

export function ScoreTrendChart({ trend, passMark }: { trend: Analytics["trend"]; passMark: number }) {
  const data: Point[] = trend.map((p, i) => ({ ...p, i: i + 1 }));
  return (
    <div>
      <ChartContainer config={{ score: { label: "Score", color: OCEAN } }} className="aspect-auto h-64 w-full">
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
            label={{ value: `Pass ${passMark}%`, position: "insideBottomLeft", fontSize: 11, fill: MUTED }}
          />
          <ChartTooltip cursor={cursorLine} content={<TrendTip />} />
          <Line
            dataKey="score"
            stroke={OCEAN}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            {...enter}
            dot={(props) => <Dot key={props.index} cx={props.cx} cy={props.cy} payload={props.payload as Point} />}
            activeDot={(props: { cx?: number; cy?: number; payload?: Point; index?: number }) => (
              <Dot key={`a${props.index}`} cx={props.cx} cy={props.cy} payload={props.payload} r={6} />
            )}
          />
        </LineChart>
      </ChartContainer>
      <Legend
        className="mt-4"
        items={[
          { label: "Passed", swatch: <span aria-hidden className="inline-block size-2.5 rounded-full bg-ocean" /> },
          { label: "Failed", swatch: <span aria-hidden className="inline-block size-2.5 rounded-full border-2 border-cherry bg-card" /> },
          { label: "Typical pass mark", swatch: <span aria-hidden className="inline-block w-4 border-t border-dashed border-steel" /> },
        ]}
      />
    </div>
  );
}
