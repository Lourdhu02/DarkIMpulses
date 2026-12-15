"use client";

import { useState } from "react";
import { Tabs as TabsPrimitive } from "radix-ui";
import { GraduationCap, Timer } from "lucide-react";
import { LayoutGroup, Reveal, motion } from "@/components/kit";
import { PageHeader } from "@/components/swiss";
import { cn } from "@/lib/utils";
import { AttemptsPanel } from "./attempts-panel";
import { SessionsPanel } from "./sessions-panel";

const TABS = [
  { id: "sessions", label: "Sessions", icon: Timer },
  { id: "attempts", label: "Attempts", icon: GraduationCap },
] as const;

export function HistoryView() {
  const [tab, setTab] = useState<string>("sessions");
  return (
    <>
      <PageHeader
        kicker="History"
        title="History"
        description="Every study session and quiz attempt. Add time you studied away from the timer, fix mistakes, or export your log."
      />
      <TabsPrimitive.Root value={tab} onValueChange={setTab} className="flex flex-col gap-5">
        <LayoutGroup>
          <TabsPrimitive.List aria-label="History" className="inline-flex h-11 w-fit items-center gap-1 rounded-full border border-border bg-card p-1 shadow-card">
            {TABS.map((t) => {
              const on = tab === t.id;
              return (
                <TabsPrimitive.Trigger
                  key={t.id}
                  value={t.id}
                  className={cn(
                    "relative inline-flex h-full items-center gap-2 rounded-full px-4 text-sm font-medium transition-colors",
                    on ? "text-background" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {on && (
                    <motion.span
                      layoutId="history-tab"
                      className="absolute inset-0 rounded-full bg-foreground"
                      transition={{ type: "spring", stiffness: 400, damping: 32 }}
                    />
                  )}
                  <t.icon className="relative size-4" />
                  <span className="relative">{t.label}</span>
                </TabsPrimitive.Trigger>
              );
            })}
          </TabsPrimitive.List>
        </LayoutGroup>
        <TabsPrimitive.Content value="sessions" className="outline-none">
          <Reveal y={10}>
            <SessionsPanel />
          </Reveal>
        </TabsPrimitive.Content>
        <TabsPrimitive.Content value="attempts" className="outline-none">
          <Reveal y={10}>
            <AttemptsPanel />
          </Reveal>
        </TabsPrimitive.Content>
      </TabsPrimitive.Root>
    </>
  );
}
