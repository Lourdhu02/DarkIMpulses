import Link from "next/link";
import { cn } from "@/lib/utils";
import { ApiError } from "@/lib/api";
import { STATUS_LABEL, pad } from "@/lib/format";
import type { AttemptStatus, TopicStatus } from "@/lib/types";
import { Skeleton } from "@/components/ui/skeleton";

export function PageHeader({
  index,
  kicker,
  title,
  description,
  actions,
  back,
}: {
  index?: number;
  kicker?: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  back?: { href: string; label: string };
}) {
  return (
    <header className="mb-14 grid grid-cols-12 gap-x-6">
      <div className="col-span-12 flex items-baseline justify-between gap-6">
        <div className="label-caps flex items-baseline gap-3">
          {index !== undefined && <span className="font-mono text-foreground">{pad(index)}</span>}
          {back ? (
            <Link href={back.href} className="hover:text-foreground">
              ← {back.label}
            </Link>
          ) : (
            kicker && <span>{kicker}</span>
          )}
        </div>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>
      <h1 className="col-span-12 mt-6 text-[clamp(2.5rem,5vw,4.5rem)] font-semibold leading-[0.95] tracking-[-0.035em] lg:col-span-9">
        {title}
      </h1>
      {description && (
        <p className="col-span-12 mt-4 max-w-[62ch] text-[0.9375rem] leading-relaxed text-muted-foreground lg:col-span-7">
          {description}
        </p>
      )}
    </header>
  );
}

export function Section({
  label,
  title,
  actions,
  children,
  className,
}: {
  label: string;
  title?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("border-t border-foreground pt-4", className)}>
      <div className="mb-6 flex items-baseline justify-between gap-4">
        <div className="flex items-baseline gap-4">
          <h2 className="label-caps text-foreground">{label}</h2>
          {title && <span className="text-sm text-muted-foreground">{title}</span>}
        </div>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>
      {children}
    </section>
  );
}

export function Stat({
  label,
  value,
  unit,
  hint,
  size = "lg",
  className,
}: {
  label: string;
  value: React.ReactNode;
  unit?: string;
  hint?: React.ReactNode;
  size?: "md" | "lg" | "xl";
  className?: string;
}) {
  const sizes = { md: "text-3xl", lg: "text-5xl", xl: "text-[5.5rem]" };
  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <div className="label-caps">{label}</div>
      <div className="flex items-baseline gap-1.5">
        <span className={cn("numeral", sizes[size])}>{value}</span>
        {unit && <span className="text-sm font-medium text-muted-foreground">{unit}</span>}
      </div>
      {hint && <div className="text-xs text-muted-foreground">{hint}</div>}
    </div>
  );
}

export function Meter({
  value,
  max = 100,
  className,
  thick,
}: {
  value: number;
  max?: number;
  className?: string;
  thick?: boolean;
}) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (100 * value) / max)) : 0;
  return (
    <div
      role="meter"
      aria-valuenow={Math.round(value)}
      aria-valuemin={0}
      aria-valuemax={max}
      className={cn("relative w-full bg-[var(--mist)]", thick ? "h-2" : "h-[3px]", className)}
    >
      <div className="absolute inset-y-0 left-0 bg-foreground transition-[width] duration-500" style={{ width: `${pct}%` }} />
    </div>
  );
}

export function SegmentMeter({ done, total, className }: { done: number; total: number; className?: string }) {
  return (
    <div className={cn("flex h-2 w-full gap-[2px]", className)} aria-label={`${done} of ${total}`}>
      {Array.from({ length: Math.max(total, 1) }, (_, i) => (
        <span key={i} className={cn("h-full flex-1", i < done ? "bg-foreground" : "bg-[var(--mist)]")} />
      ))}
    </div>
  );
}

const GLYPH: Record<string, string> = {
  passed: "■",
  recheck_due: "◩",
  in_progress: "◧",
  failed: "×",
  not_started: "□",
  violation: "×",
  timeout: "◌",
  abandoned: "◌",
};

export function StatusMark({ status, className }: { status: TopicStatus | AttemptStatus; className?: string }) {
  const strong = status === "passed" || status === "failed" || status === "violation" || status === "recheck_due";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap",
        strong ? "text-foreground" : "text-muted-foreground",
        className,
      )}
    >
      <span aria-hidden className="font-mono text-[0.8rem] leading-none">
        {GLYPH[status] ?? "□"}
      </span>
      {STATUS_LABEL[status] ?? status}
    </span>
  );
}

export function Tag({ children, solid, className }: { children: React.ReactNode; solid?: boolean; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-5 items-center border px-1.5 text-[0.6875rem] font-semibold uppercase tracking-[0.06em]",
        solid ? "border-foreground bg-foreground text-background" : "border-foreground text-foreground",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Notice({
  title,
  children,
  tone = "default",
  className,
}: {
  title?: string;
  children?: React.ReactNode;
  tone?: "default" | "strong";
  className?: string;
}) {
  return (
    <div
      role={tone === "strong" ? "alert" : undefined}
      className={cn(
        "border-l-2 border-foreground py-3 pl-4 pr-3 text-sm",
        tone === "strong" ? "bg-foreground text-background" : "bg-[var(--paper)]",
        className,
      )}
    >
      {title && <div className="mb-1 font-semibold">{title}</div>}
      {children && <div className={tone === "strong" ? "text-background/85" : "text-muted-foreground"}>{children}</div>}
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-2 border border-dashed border-[var(--ash)] px-6 py-10">
      <div className="text-sm font-medium">{title}</div>
      {children && <div className="max-w-[52ch] text-sm text-muted-foreground">{children}</div>}
    </div>
  );
}

export function ErrorState({ error, retry }: { error: unknown; retry?: () => void }) {
  const message = error instanceof Error ? error.message : "Something went wrong.";
  const offline = error instanceof ApiError && error.code === "offline";
  return (
    <Notice tone="strong" title={offline ? "Server not running" : "Could not load"}>
      <p>{message}</p>
      {retry && (
        <button type="button" onClick={retry} className="mt-2 underline underline-offset-4">
          Try again
        </button>
      )}
    </Notice>
  );
}

export function LoadingBlock({ rows = 3, className }: { rows?: number; className?: string }) {
  return (
    <div className={cn("flex flex-col gap-3", className)} role="status" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-10 w-full rounded-none bg-[var(--paper)]" />
      ))}
    </div>
  );
}

export function KeyValue({ items, className }: { items: [string, React.ReactNode][]; className?: string }) {
  return (
    <dl className={cn("grid grid-cols-[auto_1fr] gap-x-8 gap-y-2 text-sm", className)}>
      {items.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-muted-foreground">{k}</dt>
          <dd className="text-right font-medium tabular-nums">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
