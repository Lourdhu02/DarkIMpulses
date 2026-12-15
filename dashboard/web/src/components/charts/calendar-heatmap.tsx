"use client";

import { addDays, differenceInCalendarDays, format, parseISO, startOfWeek } from "date-fns";
import { useEffect, useMemo, useRef } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { motion } from "@/components/kit";
import { fmtMinutes } from "@/lib/format";
import { HEAT, INK, MUTED, heatLevel } from "./theme";
import { tipCard } from "./tip";

const LEFT = 28;
const TOP = 18;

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
  const scroller = useRef<HTMLDivElement>(null);

  const grid = useMemo(() => {
    const last = startOfWeek(end, { weekStartsOn: 1 });
    const first = addDays(last, -7 * (weeks - 1));
    const cols: { date: Date; key: string; minutes: number; future: boolean; today: boolean }[][] = [];
    for (let w = 0; w < weeks; w++) {
      const col = [];
      for (let d = 0; d < 7; d++) {
        const date = addDays(first, w * 7 + d);
        const key = format(date, "yyyy-MM-dd");
        const offset = differenceInCalendarDays(date, end);
        col.push({ date, key, minutes: days[key] ?? 0, future: offset > 0, today: offset === 0 });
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

  useEffect(() => {
    const node = scroller.current;
    if (node) node.scrollLeft = node.scrollWidth;
  }, [weeks]);

  const step = cell + gap;
  const width = weeks * step - gap + LEFT + 2;
  const height = 7 * step - gap + TOP + 2;

  return (
    <div className="w-full min-w-0">
      <div ref={scroller} className="no-scrollbar w-full overflow-x-auto">
        <svg width={width} height={height} role="img" aria-label="Daily study minutes" className="block">
          {months.map((m) => (
            <text key={m.col} x={LEFT + m.col * step} y={10} fontSize={10} fill={MUTED}>
              {m.label}
            </text>
          ))}
          {["Mon", "Wed", "Fri"].map((d, i) => (
            <text key={d} x={0} y={TOP + i * 2 * step + cell - 2} fontSize={10} fill={MUTED}>
              {d}
            </text>
          ))}
          {grid.map((col, w) => (
            <motion.g
              key={col[0].key}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3, delay: Math.min(0.6, w * 0.012) }}
            >
              {col.map((c, d) =>
                c.future ? null : (
                  <Tooltip key={c.key}>
                    <TooltipTrigger asChild>
                      <rect
                        x={LEFT + w * step}
                        y={TOP + d * step}
                        width={cell}
                        height={cell}
                        rx={3}
                        fill={HEAT[heatLevel(c.minutes, target)]}
                        stroke={c.today ? INK : "transparent"}
                        strokeWidth={1.5}
                        className="outline-none transition-[stroke] duration-150 hover:stroke-foreground"
                        tabIndex={-1}
                      />
                    </TooltipTrigger>
                    <TooltipContent sideOffset={6} className={`${tipCard} flex-col items-start gap-0.5 px-2.5 py-1.5 [&_svg]:hidden`}>
                      <span className="font-semibold">
                        {c.minutes ? fmtMinutes(c.minutes) : "No study"}
                        {c.today ? " · today" : ""}
                      </span>
                      <span className="text-muted-foreground">{format(c.date, "EEE d MMM yyyy")}</span>
                    </TooltipContent>
                  </Tooltip>
                ),
              )}
            </motion.g>
          ))}
        </svg>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[0.6875rem] text-muted-foreground">
        <span className="flex items-center gap-1.5">
          Less
          {HEAT.map((c) => (
            <span key={c} className="inline-block size-2.5 rounded-[3px]" style={{ background: c }} />
          ))}
          More
        </span>
        <span>Full colour = daily target met</span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block size-2.5 rounded-[3px] border-[1.5px] border-foreground" />
          Today
        </span>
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
