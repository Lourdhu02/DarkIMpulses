import { cn } from "@/lib/utils";
import { STATUS_LABEL } from "@/lib/format";
import type { AttemptStatus } from "@/lib/types";

const ORDER: AttemptStatus[] = ["passed", "failed", "violation", "timeout", "abandoned"];

const FILL: Record<AttemptStatus, string> = {
  passed: "bg-foreground text-background",
  failed: "hatch bg-background text-foreground",
  violation: "bg-[var(--graphite)] text-background",
  timeout: "bg-[var(--ash)] text-foreground",
  abandoned: "bg-[var(--mist)] text-foreground",
};

export function OutcomesBar({ byStatus }: { byStatus: Partial<Record<AttemptStatus, number>> }) {
  const parts = ORDER.map((s) => ({ status: s, n: byStatus[s] ?? 0 })).filter((p) => p.n > 0);
  const total = parts.reduce((a, p) => a + p.n, 0);
  if (!total) return null;
  return (
    <div>
      <div
        className="flex h-10 w-full border border-foreground"
        role="img"
        aria-label={parts.map((p) => `${STATUS_LABEL[p.status]} ${p.n}`).join(", ")}
      >
        {parts.map((p) => {
          const pct = (100 * p.n) / total;
          return (
            <div
              key={p.status}
              className={cn("flex items-center overflow-hidden px-2 text-xs font-semibold tabular-nums", FILL[p.status])}
              style={{ width: `${pct}%` }}
              title={`${STATUS_LABEL[p.status]}: ${p.n} (${Math.round(pct)}%)`}
            >
              {pct >= 9 && (
                <span className={cn("truncate", p.status === "failed" && "bg-background px-1")}>{Math.round(pct)}%</span>
              )}
            </div>
          );
        })}
      </div>
      <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-xs">
        {parts.map((p) => (
          <li key={p.status} className="flex items-center gap-2">
            <span aria-hidden className={cn("inline-block h-3 w-3 border border-foreground", FILL[p.status])} />
            <span>{STATUS_LABEL[p.status]}</span>
            <span className="font-mono tabular-nums text-muted-foreground">
              {p.n} · {Math.round((100 * p.n) / total)}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
