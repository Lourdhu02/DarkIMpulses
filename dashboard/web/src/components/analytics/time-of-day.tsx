import { parseISO } from "date-fns";
import { HEAT } from "@/components/charts/theme";
import { fmtMinutes, pad } from "@/lib/format";
import type { Session } from "@/lib/types";

export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function minutesByWeekHour(sessions: Session[]) {
  const grid = Array.from({ length: 7 }, () => Array<number>(24).fill(0));
  for (const s of sessions) {
    let cursor = parseISO(s.start).getTime();
    let left = s.seconds * 1000;
    if (!Number.isFinite(cursor)) continue;
    while (left > 0) {
      const at = new Date(cursor);
      const nextHour = new Date(at);
      nextHour.setMinutes(60, 0, 0);
      const chunk = Math.min(left, nextHour.getTime() - cursor);
      grid[(at.getDay() + 6) % 7][at.getHours()] += chunk / 60000;
      cursor += chunk;
      left -= chunk;
    }
  }
  return grid;
}

function level(minutes: number, max: number) {
  if (minutes <= 0 || max <= 0) return 0;
  const r = minutes / max;
  if (r < 0.25) return 1;
  if (r < 0.5) return 2;
  if (r < 0.8) return 3;
  return 4;
}

export function TimeOfDayGrid({ grid }: { grid: number[][] }) {
  const max = Math.max(...grid.flat());
  return (
    <div className="no-scrollbar overflow-x-auto">
      <div className="min-w-[30rem]">
        <div className="grid grid-cols-[2.25rem_repeat(24,minmax(0,1fr))] gap-[3px]" role="table" aria-label="Minutes studied by weekday and hour">
          <div role="row" className="contents">
            <span role="columnheader" />
            {Array.from({ length: 24 }, (_, h) => (
              <span key={h} role="columnheader" className="pb-1 font-mono text-[10px] text-muted-foreground">
                {h % 3 === 0 ? pad(h) : ""}
              </span>
            ))}
          </div>
          {grid.map((row, d) => (
            <div key={d} role="row" className="contents">
              <span role="rowheader" className="self-center text-[11px] text-muted-foreground">
                {WEEKDAYS[d]}
              </span>
              {row.map((m, h) => (
                <span
                  key={h}
                  role="cell"
                  className="aspect-square min-h-3 rounded-[3px] transition-transform duration-150 hover:scale-125"
                  style={{ background: HEAT[level(m, max)] }}
                  title={`${WEEKDAYS[d]} ${pad(h)}:00 · ${m > 0 ? fmtMinutes(m) : "none"}`}
                  aria-label={`${WEEKDAYS[d]} ${pad(h)}:00, ${m > 0 ? fmtMinutes(m) : "no study"}`}
                />
              ))}
            </div>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[0.6875rem] text-muted-foreground">
          <span className="flex items-center gap-1.5">
            Less
            {HEAT.map((c) => (
              <span key={c} className="inline-block size-2.5 rounded-[3px]" style={{ background: c }} />
            ))}
            More
          </span>
          <span>Shades are relative to your busiest hour</span>
        </div>
      </div>
    </div>
  );
}
