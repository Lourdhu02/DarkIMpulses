"use client";

import Link from "next/link";
import { toast } from "sonner";
import { format, parseISO } from "date-fns";
import { Section, Tag } from "@/components/swiss";
import { useMotivationAction, useTimerAction } from "@/lib/queries";
import { WORK_TYPE_LABEL, itemHref, trackName } from "@/lib/format";
import type { PlanState } from "@/lib/types";
import { cn } from "@/lib/utils";
import { failMessage, metaLine, outlineButton, solidButton } from "@/components/work/work-shared";

export function PlanCard({ plan, timerActive, className }: { plan: PlanState; timerActive: boolean; className?: string }) {
  const timer = useTimerAction();
  const motivation = useMotivationAction();
  const item = plan.item;
  const when = plan.is_today ? "today" : format(parseISO(plan.date), "EEE");
  const title = `Planned for ${when}${plan.time ? ` at ${plan.time}` : ""}`;

  const start = () =>
    timer.mutate(
      { action: "start", body: { track: item.track, item: item.id, minutes: item.minutes || undefined } },
      {
        onSuccess: () => toast.success(`Block started: ${item.title}`),
        onError: (err) => toast.error(failMessage(err)),
      },
    );

  const clear = () =>
    motivation.mutate(
      { action: "plan", body: { item: null } },
      {
        onSuccess: () => toast.success("Plan cleared"),
        onError: (err) => toast.error(failMessage(err)),
      },
    );

  return (
    <Section
      label="Plan"
      title={title}
      className={cn("col-span-12", className)}
      actions={
        <button
          type="button"
          onClick={clear}
          disabled={motivation.isPending}
          className="text-sm font-medium underline-offset-4 hover:underline disabled:opacity-50"
        >
          Clear
        </button>
      }
    >
      <div className="grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-3">
        <div className="min-w-0">
          <div className="mb-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="label-caps text-foreground">{trackName(item.track)}</span>
            <Tag>{WORK_TYPE_LABEL[item.type] ?? item.type}</Tag>
            {plan.time && <Tag solid>{plan.time}</Tag>}
          </div>
          <Link
            href={itemHref(item.id)}
            className="block truncate text-lg font-semibold tracking-[-0.01em] hover:underline hover:underline-offset-4"
          >
            {item.title}
          </Link>
          <div className="mt-0.5 text-xs text-muted-foreground">
            {metaLine([item.phase_title, item.difficulty, item.minutes ? `${item.minutes} min` : null])}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link href={itemHref(item.id)} aria-label={`Open ${item.title}`} className={outlineButton}>
            Open
          </Link>
          <button
            type="button"
            onClick={start}
            disabled={timer.isPending || timerActive}
            aria-label={`Start a block on ${item.title}`}
            className={solidButton}
          >
            Start
          </button>
        </div>
      </div>
    </Section>
  );
}
