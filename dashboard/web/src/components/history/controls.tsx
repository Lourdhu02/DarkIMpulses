"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Chip, buttonClass, motion } from "@/components/kit";
import type { Session } from "@/lib/types";
import { cn } from "@/lib/utils";

export const fieldClass =
  "h-9 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground transition-colors placeholder:text-steel hover:border-ash focus-visible:border-ocean focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ocean disabled:cursor-not-allowed disabled:bg-paper disabled:text-muted-foreground aria-invalid:border-cherry";

export const thClass =
  "label-caps sticky top-0 z-10 h-10 whitespace-nowrap border-b border-border bg-paper px-3 text-left align-middle font-semibold first:pl-5 last:pr-5";
export const tdClass = "border-b border-border px-3 py-2.5 align-middle first:pl-5 last:pr-5";
export const numClass = "text-right tabular-nums";
export const rowClass = "group transition-colors hover:bg-paper/70 [&:last-child>td]:border-b-0";
export const tableWrap = "max-h-[min(70vh,44rem)] overflow-auto";
export const dialogClass = "gap-5 rounded-2xl border border-border p-6 shadow-pop ring-0";
export const iconButton =
  "grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground transition-[background-color,color,transform] duration-150 hover:bg-mist hover:text-foreground active:scale-[0.94]";

export const rowMotion = (i: number) => ({
  initial: { opacity: 0, y: 6 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.25, delay: Math.min(i * 0.015, 0.3) },
});

export function Field({
  id,
  label,
  hint,
  error,
  children,
  className,
}: {
  id: string;
  label: string;
  hint?: React.ReactNode;
  error?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="label-caps text-foreground">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-xs font-medium text-cherry-deep">
          × {error}
        </p>
      ) : (
        hint && <p className="text-xs text-muted-foreground">{hint}</p>
      )}
    </div>
  );
}

export function NativeSelect({ className, children, ...props }: React.ComponentProps<"select">) {
  return (
    <select
      className={cn(fieldClass, "cursor-pointer appearance-none bg-[length:10px] pr-8", className)}
      {...props}
      style={{
        backgroundImage:
          "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 6'%3E%3Cpath d='M1 1l4 4 4-4' fill='none' stroke='%236b6b6b' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E\")",
        backgroundRepeat: "no-repeat",
        backgroundPosition: "right 0.75rem center",
      }}
    >
      {children}
    </select>
  );
}

export function Segmented<T extends string>({
  id,
  label,
  options,
  value,
  onChange,
  className,
}: {
  id: string;
  label: string;
  options: readonly { id: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  className?: string;
}) {
  return (
    <fieldset className={cn("min-w-0", className)}>
      <legend className="sr-only">{label}</legend>
      <div className="no-scrollbar flex h-9 items-center gap-0.5 overflow-x-auto rounded-full border border-border bg-paper p-0.5">
        {options.map((o) => {
          const on = value === o.id;
          return (
            <button
              key={o.id}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(o.id)}
              className={cn(
                "relative h-full shrink-0 rounded-full px-3 text-xs font-medium transition-colors",
                on ? "text-background" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {on && (
                <motion.span
                  layoutId={`seg-${id}`}
                  className="absolute inset-0 rounded-full bg-foreground"
                  transition={{ type: "spring", stiffness: 400, damping: 32 }}
                />
              )}
              <span className="relative whitespace-nowrap">{o.label}</span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

const OUTCOME: Record<Exclude<Session["outcome"], "">, { label: string; glyph: string; tone: "ocean" | "cherry" | "neutral" }> = {
  completed: { label: "Completed", glyph: "■", tone: "ocean" },
  abandoned: { label: "Abandoned", glyph: "×", tone: "cherry" },
  overtime: { label: "Overtime", glyph: "+", tone: "neutral" },
};

export function OutcomeChip({ outcome }: { outcome: Session["outcome"] }) {
  if (!outcome) return <span className="text-muted-foreground">—</span>;
  const o = OUTCOME[outcome];
  return (
    <Chip tone={o.tone} icon={<span aria-hidden className="font-mono text-[0.7rem] leading-none">{o.glyph}</span>}>
      {o.label}
    </Chip>
  );
}

export function Pager({
  page,
  pages,
  onPage,
  total,
  size,
}: {
  page: number;
  pages: number;
  onPage: (p: number) => void;
  total: number;
  size: number;
}) {
  if (pages <= 1) return null;
  const from = page * size + 1;
  const to = Math.min(total, (page + 1) * size);
  return (
    <nav aria-label="Pagination" className="flex items-center justify-between gap-4 border-t border-border px-5 py-3 text-sm">
      <span className="text-xs tabular-nums text-muted-foreground">
        {from}–{to} of {total}
      </span>
      <div className="flex items-center gap-2">
        <button type="button" className={buttonClass("outline", "sm")} onClick={() => onPage(page - 1)} disabled={page === 0}>
          <ChevronLeft className="size-3.5" />
          Newer
        </button>
        <span className="px-1 font-mono text-xs tabular-nums">
          {page + 1}/{pages}
        </span>
        <button type="button" className={buttonClass("outline", "sm")} onClick={() => onPage(page + 1)} disabled={page >= pages - 1}>
          Older
          <ChevronRight className="size-3.5" />
        </button>
      </div>
    </nav>
  );
}
