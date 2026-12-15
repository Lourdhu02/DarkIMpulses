"use client";

import { Bar } from "@/components/kit";
import { fmtPct } from "@/lib/format";

type Row = { label: string; n: number; accuracy: number | null };

export function AccuracyBars({ rows }: { rows: Row[] }) {
  const known = rows.filter((r): r is Row & { accuracy: number } => r.accuracy !== null);
  const low = known.length > 1 ? known.reduce((a, b) => (b.accuracy < a.accuracy ? b : a)) : null;
  const spread = known.length > 1 && known.some((r) => r.accuracy !== known[0].accuracy);
  return (
    <ul className="flex flex-col gap-4">
      {rows.map((r) => {
        const weakest = spread && low === r;
        return (
          <li key={r.label} className="min-w-0">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="flex min-w-0 items-baseline gap-2">
                <span className="truncate font-medium">{r.label}</span>
                {weakest && <span className="shrink-0 text-[0.6875rem] font-medium text-cherry-deep">lowest</span>}
              </span>
              <span className="shrink-0 text-xs tabular-nums">
                {r.accuracy === null ? (
                  <span className="text-muted-foreground">no data</span>
                ) : (
                  <>
                    <span className="font-mono text-sm font-semibold text-foreground">{fmtPct(r.accuracy)}</span>
                    <span className="text-muted-foreground"> · n {r.n}</span>
                  </>
                )}
              </span>
            </div>
            <Bar value={r.accuracy ?? 0} tone={weakest ? "cherry" : "ocean"} thick className="mt-2" label={`${r.label} accuracy`} />
          </li>
        );
      })}
    </ul>
  );
}
