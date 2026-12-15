"use client";

import { LayoutGroup, motion } from "@/components/kit";
import { cn } from "@/lib/utils";

export interface PillOption<T extends string> {
  id: T;
  label: string;
  count?: number;
  icon?: React.ReactNode;
  hint?: string;
}

export function Pills<T extends string>({
  name,
  label,
  options,
  value,
  onChange,
  kind = "tabs",
  className,
}: {
  name: string;
  label: string;
  options: PillOption<T>[];
  value: T;
  onChange: (id: T) => void;
  kind?: "tabs" | "toggle";
  className?: string;
}) {
  const tabs = kind === "tabs";
  return (
    <LayoutGroup id={name}>
      <div
        role={tabs ? "tablist" : "group"}
        aria-label={label}
        className={cn("no-scrollbar inline-flex max-w-full gap-1 overflow-x-auto rounded-full border border-border bg-card p-1", className)}
      >
        {options.map((o) => {
          const active = o.id === value;
          return (
            <button
              key={o.id}
              type="button"
              role={tabs ? "tab" : undefined}
              aria-selected={tabs ? active : undefined}
              aria-pressed={tabs ? undefined : active}
              aria-label={o.hint}
              onClick={() => onChange(o.id)}
              className={cn(
                "relative inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-medium transition-colors",
                active ? "text-background" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {active && (
                <motion.span
                  layoutId={`${name}-pill`}
                  className="absolute inset-0 rounded-full bg-foreground"
                  transition={{ type: "spring", stiffness: 400, damping: 32 }}
                />
              )}
              <span className="relative inline-flex items-center gap-1.5">
                {o.label}
                {o.icon}
                {o.count !== undefined && (
                  <span className={cn("font-mono tabular-nums", active ? "text-background/70" : "opacity-80")}>{o.count}</span>
                )}
              </span>
            </button>
          );
        })}
      </div>
    </LayoutGroup>
  );
}
