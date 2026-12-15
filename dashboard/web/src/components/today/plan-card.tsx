"use client";

import Link from "next/link";
import { toast } from "sonner";
import { format, parseISO } from "date-fns";
import { CalendarCheck } from "lucide-react";
import { Tag } from "@/components/swiss";
import { Chip, Panel, buttonClass } from "@/components/kit";
import { useMotivationAction, useTimerAction } from "@/lib/queries";
import { WORK_TYPE_LABEL, itemHref, trackName } from "@/lib/format";
import type { PlanState } from "@/lib/types";
import { cn } from "@/lib/utils";
import { failMessage, metaLine } from "@/components/work/work-shared";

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
    <Panel tone="ocean" className={cn("flex flex-wrap items-center gap-x-6 gap-y-4", className)}>
      <span className="grid size-11 shrink-0 place-items-center rounded-full bg-ocean text-white">
        <CalendarCheck className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex flex-wrap items-center gap-2">
          <span className="label-caps text-ocean-deep">{title}</span>
          <Tag>{WORK_TYPE_LABEL[item.type] ?? item.type}</Tag>
          {plan.time && <Chip tone="ink">{plan.time}</Chip>}
        </div>
        <Link href={itemHref(item.id)} className="block truncate text-lg font-semibold tracking-[-0.01em] underline-offset-4 hover:underline">
          {item.title}
        </Link>
        <div className="mt-0.5 text-xs text-foreground/70">
          {metaLine([trackName(item.track), item.phase_title, item.difficulty, item.minutes ? `${item.minutes} min` : null])}
        </div>
      </div>
      <div className="flex items-center gap-2">
        <button type="button" onClick={clear} disabled={motivation.isPending} className={buttonClass("ghost", "md")}>
          Clear
        </button>
        <Link href={itemHref(item.id)} aria-label={`Open ${item.title}`} className={buttonClass("outline", "md")}>
          Open
        </Link>
        <button
          type="button"
          onClick={start}
          disabled={timer.isPending || timerActive}
          aria-label={`Start a block on ${item.title}`}
          className={buttonClass("ocean", "md")}
        >
          Start block
        </button>
      </div>
    </Panel>
  );
}
