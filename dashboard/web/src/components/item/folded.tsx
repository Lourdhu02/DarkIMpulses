"use client";

import { useState } from "react";
import { Collapsible } from "radix-ui";
import { Markdown } from "@/components/swiss/markdown";
import { cn } from "@/lib/utils";

export function Folded({ label, body, warning }: { label: string; body: string; warning?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Collapsible.Root open={open} onOpenChange={setOpen} className="border-t border-foreground">
      <Collapsible.Trigger
        className={cn(
          "flex w-full items-baseline justify-between gap-4 py-4 text-left hover:bg-[var(--paper)]",
          open && "bg-[var(--paper)]",
        )}
      >
        <span className="flex items-baseline gap-4">
          <span className="label-caps text-foreground">{label}</span>
          {warning && !open && <span className="text-xs text-muted-foreground">{warning}</span>}
        </span>
        <span aria-hidden className="font-mono text-sm">
          {open ? "–" : "+"}
        </span>
      </Collapsible.Trigger>
      <Collapsible.Content className="pb-6 pt-2">
        <Markdown>{body}</Markdown>
      </Collapsible.Content>
    </Collapsible.Root>
  );
}
