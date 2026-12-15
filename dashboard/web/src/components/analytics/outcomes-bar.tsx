"use client";

import { EASE, motion } from "@/components/kit";
import { STATUS_LABEL } from "@/lib/format";
import type { AttemptStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

const ORDER: AttemptStatus[] = ["passed", "failed", "violation", "timeout", "abandoned"];

const FILL: Record<AttemptStatus, string> = {
  passed: "bg-ocean text-white",
  failed: "bg-cherry text-white",
  violation: "bg-foreground text-background",
  timeout: "bg-steel text-foreground",
  abandoned: "bg-ash text-foreground",
};

const GLYPH: Record<AttemptStatus, string> = { passed: "■", failed: "×", violation: "×", timeout: "◌", abandoned: "◌" };

export function OutcomesBar({ byStatus }: { byStatus: Partial<Record<AttemptStatus, number>> }) {
  const parts = ORDER.map((s) => ({ status: s, n: byStatus[s] ?? 0 })).filter((p) => p.n > 0);
  const total = parts.reduce((a, p) => a + p.n, 0);
  if (!total) return null;
  return (
    <div>
      <div
        className="flex h-9 w-full gap-0.5 overflow-hidden rounded-lg"
        role="img"
        aria-label={parts.map((p) => `${STATUS_LABEL[p.status]} ${p.n}`).join(", ")}
      >
        {parts.map((p, i) => {
          const pct = (100 * p.n) / total;
          return (
            <motion.div
              key={p.status}
              className={cn("flex min-w-1 items-center overflow-hidden text-xs font-semibold tabular-nums", FILL[p.status])}
              initial={{ width: 0 }}
              animate={{ width: `${pct}%` }}
              transition={{ duration: 0.8, ease: EASE, delay: i * 0.06 }}
              title={`${STATUS_LABEL[p.status]}: ${p.n} (${Math.round(pct)}%)`}
            >
              {pct >= 9 && <span className="truncate px-2.5">{Math.round(pct)}%</span>}
            </motion.div>
          );
        })}
      </div>
      <ul className="mt-4 grid grid-cols-1 gap-x-5 gap-y-2 text-xs min-[420px]:grid-cols-2">
        {parts.map((p) => (
          <li key={p.status} className="flex min-w-0 items-center gap-2">
            <span aria-hidden className={cn("grid size-4 shrink-0 place-items-center rounded-[4px] font-mono text-[0.625rem] leading-none", FILL[p.status])}>
              {GLYPH[p.status]}
            </span>
            <span className="truncate">{STATUS_LABEL[p.status]}</span>
            <span className="ml-auto shrink-0 font-mono tabular-nums text-muted-foreground">
              {p.n} · {Math.round((100 * p.n) / total)}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
