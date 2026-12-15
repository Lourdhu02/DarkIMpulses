import Link from "next/link";
import { cn } from "@/lib/utils";
import { ApiError } from "@/lib/api";
import { STATUS_LABEL } from "@/lib/format";
import type { AttemptStatus, TopicStatus } from "@/lib/types";
import { Skeleton } from "@/components/ui/skeleton";

export function PageHeader({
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
    <header className="mb-7 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        <div className="label-caps flex items-center gap-2.5">
          {back ? (
            <Link href={back.href} className="transition-colors hover:text-ocean">
              ← {back.label}
            </Link>
          ) : (
            kicker && <span>{kicker}</span>
          )}
        </div>
        <h1 className="mt-3 text-[clamp(1.75rem,3vw,2.5rem)] font-semibold leading-[1.05] tracking-[-0.03em]">{title}</h1>
        {description && <p className="mt-2 max-w-[68ch] text-sm leading-relaxed text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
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
    <section className={cn("surface min-w-0 p-5 sm:p-6", className)}>
      <div className="mb-5 flex items-baseline justify-between gap-4">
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
  const sizes = { md: "text-3xl", lg: "text-4xl", xl: "text-6xl" };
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
  tone = "ocean",
}: {
  value: number;
  max?: number;
  className?: string;
  thick?: boolean;
  tone?: "ocean" | "cherry" | "ink";
}) {
  const fill = { ocean: "bg-ocean", cherry: "bg-cherry", ink: "bg-foreground" }[tone];
  const pct = max > 0 ? Math.min(100, Math.max(0, (100 * value) / max)) : 0;
  return (
    <div
      role="meter"
      aria-valuenow={Math.round(value)}
      aria-valuemin={0}
      aria-valuemax={max}
      className={cn("relative w-full overflow-hidden rounded-full bg-mist", thick ? "h-2.5" : "h-1.5", className)}
    >
      <div className={cn("absolute inset-y-0 left-0 rounded-full transition-[width] duration-700 ease-out", fill)} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function SegmentMeter({ done, total, className }: { done: number; total: number; className?: string }) {
  return (
    <div className={cn("flex h-2 w-full gap-[3px]", className)} aria-label={`${done} of ${total}`}>
      {Array.from({ length: Math.max(total, 1) }, (_, i) => (
        <span key={i} className={cn("h-full flex-1 rounded-full", i < done ? "bg-ocean" : "bg-mist")} />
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
  const tone =
    status === "passed"
      ? "text-ocean-deep"
      : status === "failed" || status === "violation" || status === "recheck_due"
        ? "text-cherry-deep"
        : status === "in_progress"
          ? "text-foreground"
          : "text-muted-foreground";
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap", tone, className)}>
      <span aria-hidden className="font-mono text-[0.8rem] leading-none">
        {GLYPH[status] ?? "□"}
      </span>
      {STATUS_LABEL[status] ?? status}
    </span>
  );
}

export function Tag({
  children,
  solid,
  tone,
  className,
}: {
  children: React.ReactNode;
  solid?: boolean;
  tone?: "ocean" | "cherry";
  className?: string;
}) {
  const look = solid
    ? "border-foreground bg-foreground text-background"
    : tone === "ocean"
      ? "border-ocean-line bg-ocean-soft text-ocean-deep"
      : tone === "cherry"
        ? "border-cherry-line bg-cherry-soft text-cherry-deep"
        : "border-border bg-paper text-foreground";
  return (
    <span
      className={cn(
        "inline-flex h-5 items-center rounded-full border px-2 text-[0.625rem] font-semibold uppercase tracking-[0.06em]",
        look,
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
        "rounded-lg border py-3 pl-4 pr-3 text-sm",
        tone === "strong" ? "border-cherry-line bg-cherry-soft" : "border-ocean-line bg-ocean-soft",
        className,
      )}
    >
      {title && <div className={cn("mb-1 font-semibold", tone === "strong" ? "text-cherry-deep" : "text-ocean-deep")}>{title}</div>}
      {children && <div className="text-foreground/75">{children}</div>}
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="dot-grid flex flex-col items-start gap-2 rounded-xl border border-dashed border-ash px-6 py-10">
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
        <Skeleton key={i} className="h-12 w-full rounded-lg bg-mist/70" />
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
