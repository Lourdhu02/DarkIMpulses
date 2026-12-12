import { fmtPct } from "@/lib/format";

export function AccuracyBars({ rows }: { rows: { label: string; n: number; accuracy: number | null }[] }) {
  return (
    <ul className="grid gap-4">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[7.5rem_1fr_auto] items-center gap-x-4 text-sm sm:grid-cols-[9rem_1fr_auto]">
          <span className="truncate">{r.label}</span>
          <div className="relative h-4 bg-[var(--paper)]" aria-hidden>
            {r.accuracy !== null && (
              <div className="absolute inset-y-0 left-0 bg-foreground transition-[width] duration-500" style={{ width: `${r.accuracy}%` }} />
            )}
          </div>
          <span className="w-28 text-right text-xs tabular-nums">
            {r.accuracy === null ? (
              <span className="text-muted-foreground">no data</span>
            ) : (
              <>
                <span className="font-mono font-semibold text-foreground">{fmtPct(r.accuracy)}</span>
                <span className="text-muted-foreground"> · n {r.n}</span>
              </>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}
