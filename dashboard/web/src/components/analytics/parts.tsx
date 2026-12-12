import { cn } from "@/lib/utils";

export function Takeaway({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={cn("mb-6 max-w-[70ch] text-[0.9375rem] leading-snug text-foreground", className)}>{children}</p>;
}

export function TipBox({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-w-40 gap-1 border border-foreground bg-background px-3 py-2 text-xs text-foreground">
      {children}
    </div>
  );
}

export function Swatch({ color, className }: { color?: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("inline-block h-2.5 w-2.5 shrink-0 border border-[var(--ash)]", className)}
      style={color ? { background: color } : undefined}
    />
  );
}

export const thClass = "label-caps h-9 border-b border-foreground px-2 text-left align-bottom font-semibold first:pl-0";
export const tdClass = "border-b border-border px-2 py-2.5 align-middle first:pl-0";
export const numClass = "text-right tabular-nums";
