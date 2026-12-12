import { cn } from "@/lib/utils";

export const fieldClass =
  "h-9 w-full rounded-none border border-foreground bg-background px-3 text-sm text-foreground placeholder:text-[var(--steel)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-foreground";

export const thClass = "label-caps h-9 border-b border-foreground px-2 text-left align-bottom font-semibold first:pl-0";
export const tdClass = "border-b border-border px-2 py-2.5 align-middle first:pl-0";
export const numClass = "text-right tabular-nums";

export const outlineBtn = "h-9 rounded-none border-foreground px-4";
export const solidBtn = "h-9 rounded-none px-4";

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
        <p id={`${id}-error`} className="text-xs font-semibold text-foreground">
          × {error}
        </p>
      ) : (
        hint && <p className="text-xs text-muted-foreground">{hint}</p>
      )}
    </div>
  );
}

export function NativeSelect({
  className,
  children,
  ...props
}: React.ComponentProps<"select">) {
  return (
    <select className={cn(fieldClass, "cursor-pointer appearance-none bg-[length:10px] pr-8", className)} {...props}
      style={{
        backgroundImage:
          "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 6'%3E%3Cpath d='M1 1l4 4 4-4' fill='none' stroke='%230a0a0a' stroke-width='1.5'/%3E%3C/svg%3E\")",
        backgroundRepeat: "no-repeat",
        backgroundPosition: "right 0.75rem center",
      }}
    >
      {children}
    </select>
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
    <nav aria-label="Pagination" className="mt-6 flex items-center justify-between gap-4 text-sm">
      <span className="tabular-nums text-muted-foreground">
        {from}–{to} of {total}
      </span>
      <div className="flex items-center gap-1">
        <button
          type="button"
          className="h-9 border border-foreground px-3 disabled:border-border disabled:text-muted-foreground"
          onClick={() => onPage(page - 1)}
          disabled={page === 0}
        >
          ← Newer
        </button>
        <span className="px-3 font-mono text-xs tabular-nums">
          {page + 1}/{pages}
        </span>
        <button
          type="button"
          className="h-9 border border-foreground px-3 disabled:border-border disabled:text-muted-foreground"
          onClick={() => onPage(page + 1)}
          disabled={page >= pages - 1}
        >
          Older →
        </button>
      </div>
    </nav>
  );
}
