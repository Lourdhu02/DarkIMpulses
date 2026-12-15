"use client";

import { EASE, motion } from "@/components/kit";
import { cn } from "@/lib/utils";

export const tipCard = "rounded-lg border border-border bg-card text-xs text-foreground shadow-lift";

export function ChartTip({ title, meta, children, className }: { title?: React.ReactNode; meta?: React.ReactNode; children?: React.ReactNode; className?: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 4, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.2, ease: EASE }}
      className={cn(tipCard, "grid min-w-40 gap-1.5 px-3 py-2.5", className)}
    >
      {title && <div className="font-semibold leading-tight">{title}</div>}
      {meta && <div className="text-muted-foreground">{meta}</div>}
      {children}
    </motion.div>
  );
}

export function TipRow({ label, value, color, strong }: { label: React.ReactNode; value: React.ReactNode; color?: string; strong?: boolean }) {
  return (
    <div className={cn("flex items-center justify-between gap-5", strong && "border-t border-border pt-1.5 font-medium")}>
      <span className={cn("flex items-center gap-1.5", !strong && "text-muted-foreground")}>
        {color && <Swatch color={color} />}
        {label}
      </span>
      <span className="font-mono tabular-nums">{value}</span>
    </div>
  );
}

export function Swatch({ color, className, round }: { color?: string; className?: string; round?: boolean }) {
  return (
    <span
      aria-hidden
      className={cn("inline-block size-2.5 shrink-0", round ? "rounded-full" : "rounded-[3px]", className)}
      style={color ? { background: color } : undefined}
    />
  );
}

export function Legend({ items, className, label }: { items: { label: string; color?: string; swatch?: React.ReactNode }[]; className?: string; label?: string }) {
  return (
    <ul aria-label={label} className={cn("flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground", className)}>
      {items.map((it) => (
        <li key={it.label} className="flex items-center gap-1.5">
          {it.swatch ?? <Swatch color={it.color} />}
          {it.label}
        </li>
      ))}
    </ul>
  );
}
