"use client";

import { addDays, differenceInCalendarDays, format, parseISO, startOfWeek } from "date-fns";
import { useMemo } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { fmtMinutes } from "@/lib/format";
import { HEAT, heatLevel } from "./theme";

export function CalendarHeatmap({
  days,
  weeks = 53,
  target = 60,
  cell = 12,
  gap = 3,
  end = new Date(),
}: {
  days: Record<string, number>;
  weeks?: number;
  target?: number;
  cell?: number;
  gap?: number;
  end?: Date;
}) {
  const grid = useMemo(() => {
    const last = startOfWeek(end, { weekStartsOn: 1 });
    const first = addDays(last, -7 * (weeks - 1));
    const cols: { date: Date; key: string; minutes: number; future: boolean }[][] = [];
    for (let w = 0; w < weeks; w++) {
      const col = [];
      for (let d = 0; d < 7; d++) {
        const date = addDays(first, w * 7 + d);
        const key = format(date, "yyyy-MM-dd");
        col.push({ date, key, minutes: days[key] ?? 0, future: differenceInCalendarDays(date, end) > 0 });
      }
      cols.push(col);
    }
    return cols;
  }, [days, weeks, end]);

  const months = useMemo(() => {
    const out: { col: number; label: string }[] = [];
    let prev = -1;
    grid.forEach((col, i) => {
      const m = col[0].date.getMonth();
      if (m !== prev) {
        out.push({ col: i, label: format(col[0].date, "MMM") });
        prev = m;
      }
    });
    return out.filter((m, i) => i === 0 || m.col - out[i - 1].col >= 3);
  }, [grid]);

  const step = cell + gap;
  const width = weeks * step - gap + 28;
  const height = 7 * step - gap + 18;

  return (
    <div className="w-full overflow-x-auto">
      <svg width={width} height={height} role="img" aria-label="Daily study minutes" className="block">
        {months.map((m) => (
          <text key={m.col} x={28 + m.col * step} y={10} fontSize={10} fill="#6b6b6b">
            {m.label}
          </text>
        ))}
        {["Mon", "Wed", "Fri"].map((d, i) => (
          <text key={d} x={0} y={18 + (i * 2) * step + cell - 2} fontSize={10} fill="#6b6b6b">
            {d}
          </text>
        ))}
        {grid.map((col, w) =>
          col.map((c, d) =>
            c.future ? null : (
              <Tooltip key={c.key}>
                <TooltipTrigger asChild>
                  <rect
                    x={28 + w * step}
                    y={18 + d * step}
                    width={cell}
                    height={cell}
                    fill={HEAT[heatLevel(c.minutes, target)]}
                    className="outline-none"
                    tabIndex={-1}
                  />
                </TooltipTrigger>
                <TooltipContent className="rounded-none bg-foreground px-2 py-1 text-xs text-background">
                  {format(c.date, "EEE d MMM yyyy")} · {c.minutes ? fmtMinutes(c.minutes) : "no study"}
                </TooltipContent>
              </Tooltip>
            ),
          ),
        )}
      </svg>
      <div className="mt-3 flex items-center gap-2 text-[0.6875rem] text-muted-foreground">
        Less
        {HEAT.map((c) => (
          <span key={c} className="inline-block h-2.5 w-2.5" style={{ background: c }} />
        ))}
        More
        <span className="ml-3">Full square = daily target met</span>
      </div>
    </div>
  );
}

export function minutesByDay(sessions: { start: string; seconds: number }[]) {
  const out: Record<string, number> = {};
  for (const s of sessions) {
    const key = format(parseISO(s.start), "yyyy-MM-dd");
    out[key] = (out[key] ?? 0) + s.seconds / 60;
  }
  return out;
}
