"use client";

import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import { AnimatePresence, EASE, motion } from "@/components/kit";
import { Markdown } from "@/components/swiss/markdown";
import { cn } from "@/lib/utils";

export function Folded({
  label,
  body,
  warning,
  icon,
  children,
}: {
  label: string;
  body?: string;
  warning?: string;
  icon?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className={cn("surface overflow-hidden transition-colors duration-200", open && "border-ash")}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className="group flex w-full items-center gap-3 rounded-none px-5 py-3.5 text-left transition-colors hover:bg-paper sm:px-6"
      >
        {icon && (
          <span className="grid size-7 shrink-0 place-items-center rounded-md bg-paper text-foreground transition-colors group-hover:bg-mist">
            {icon}
          </span>
        )}
        <span className="label-caps shrink-0 text-foreground">{label}</span>
        {warning && !open && <span className="min-w-0 truncate text-xs text-muted-foreground">{warning}</span>}
        <ChevronDown
          aria-hidden
          className={cn("ml-auto size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-hover:text-foreground", open && "rotate-180")}
        />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={id}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: EASE }}
            className="overflow-hidden"
          >
            <div className="border-t border-border px-5 py-4 sm:px-6 sm:py-5">{children ?? <Markdown>{body ?? ""}</Markdown>}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
