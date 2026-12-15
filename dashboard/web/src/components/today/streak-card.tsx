"use client";

import { toast } from "sonner";
import { format, parseISO } from "date-fns";
import { Check, Flame } from "lucide-react";
import { Notice } from "@/components/swiss";
import { Chip, CountUp, Panel, PanelHeader, buttonClass, motion, EASE } from "@/components/kit";
import { useMotivationAction } from "@/lib/queries";
import type { StreakState } from "@/lib/types";
import { cn } from "@/lib/utils";
import { failMessage } from "@/components/work/work-shared";

const DAY = ["M", "T", "W", "T", "F", "S", "S"];

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function weekLine(s: StreakState) {
  const { done, target, rest_left } = s.week;
  if (done >= target) return "Week on track";
  return `${done} of ${target} days · ${plural(rest_left, "rest day")} left`;
}

export function StreakCard({ streak, className }: { streak: StreakState; className?: string }) {
  const action = useMotivationAction();
  const broken = !!streak.broken_on;
  const brokeDay = streak.broken_on ? format(parseISO(streak.broken_on), "EEE") : "";
  const alive = streak.days > 0;

  const repair = () =>
    action.mutate(
      { action: "repair" },
      {
        onSuccess: () => toast.success("Streak repaired"),
        onError: (err) => toast.error(failMessage(err)),
      },
    );

  return (
    <Panel className={cn("flex flex-col", className)}>
      <PanelHeader
        label="Streak"
        icon={<Flame className={cn("size-4", alive ? "text-cherry" : "text-steel")} />}
        actions={<Chip tone={streak.week.on_track ? "ocean" : "cherry"}>{streak.week.on_track ? "On track" : "At risk"}</Chip>}
      />
      <div className="flex items-end justify-between gap-4">
        <div className="flex items-baseline gap-2">
          <motion.span
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 240, damping: 16 }}
            className={cn("grid size-12 place-items-center rounded-full", alive ? "bg-cherry text-white glow-cherry" : "bg-mist text-steel")}
          >
            <Flame className="size-6" />
          </motion.span>
          <CountUp value={streak.days} className="numeral text-6xl" />
          <span className="text-sm font-medium text-muted-foreground">{streak.days === 1 ? "day" : "days"}</span>
        </div>
        <div className="text-right text-xs text-muted-foreground">
          <div className="font-medium text-foreground">{weekLine(streak)}</div>
          <div>
            Longest {streak.longest} · {plural(streak.weeks, "full week")}
          </div>
        </div>
      </div>

      <ol className="mt-5 grid grid-cols-7 gap-1.5" aria-label="This week">
        {streak.week.days.map((d, i) => (
          <motion.li
            key={d.date}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: EASE, delay: 0.1 + i * 0.04 }}
            aria-label={`${format(parseISO(d.date), "EEEE")}: ${d.future ? "ahead" : d.active ? "active" : d.today ? "not yet" : "missed"}`}
            className={cn(
              "flex flex-col items-center gap-1.5 rounded-lg border py-2",
              d.active ? "border-cherry bg-cherry text-white" : d.future ? "border-dashed border-ash text-steel" : "border-border bg-paper text-steel",
              d.today && !d.active && "border-cherry bg-card text-foreground",
            )}
          >
            <span className="text-[0.625rem] font-semibold uppercase" aria-hidden>
              {DAY[i]}
            </span>
            <span className="grid size-4 place-items-center" aria-hidden>
              {d.active ? <Check className="size-3.5" strokeWidth={3} /> : <span className={cn("size-1.5 rounded-full", d.today ? "bg-cherry" : "bg-ash")} />}
            </span>
          </motion.li>
        ))}
      </ol>

      {!alive && (
        <p className="mt-4 text-sm text-muted-foreground">
          {streak.longest ? `Longest ${streak.longest}. One item today restarts it.` : "One finished item or focus block today starts it."}
        </p>
      )}

      {broken && streak.repair_available && (
        <Notice tone="strong" title={`Streak broke on ${brokeDay}.`} className="mt-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>Repair it (one per 14 days).</span>
            <button type="button" onClick={repair} disabled={action.isPending} className={buttonClass("cherry", "sm")}>
              Repair
            </button>
          </div>
        </Notice>
      )}
      {broken && !streak.repair_available && alive && (
        <p className="mt-4 text-xs text-muted-foreground">
          Rebuilding after a break on {brokeDay}. {plural(streak.allowance, "rest day")} a week keep it alive.
        </p>
      )}
    </Panel>
  );
}
