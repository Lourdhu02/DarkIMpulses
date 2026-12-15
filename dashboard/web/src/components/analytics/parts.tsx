import { cn } from "@/lib/utils";

export function Takeaway({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={cn("mb-4 max-w-[70ch] text-sm leading-snug text-muted-foreground", className)}>{children}</p>;
}

export const thClass = "label-caps h-9 whitespace-nowrap border-b border-border px-3 text-left align-middle font-semibold first:pl-0 last:pr-0";
export const tdClass = "border-b border-border px-3 py-2.5 align-middle first:pl-0 last:pr-0";
export const numClass = "text-right tabular-nums";
