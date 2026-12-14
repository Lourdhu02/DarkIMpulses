"use client";

import { toast } from "sonner";
import { format, parseISO } from "date-fns";
import { Notice, Section } from "@/components/swiss";
import { useMotivationAction } from "@/lib/queries";
import type { StreakState } from "@/lib/types";
import { cn } from "@/lib/utils";
import { failMessage, smallSolid } from "@/components/work/work-shared";

const DAY = ["M", "T", "W", "T", "F", "S", "S"];

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function weekLine(s: StreakState) {
  const { done, target, rest_left } = s.week;
  if (done >= target) return "On track";
  return `${done} of ${plural(target, "day")}, ${plural(rest_left, "rest day")} left`;
}

export function StreakCard({ streak, className }: { streak: StreakState; className?: string }) {
  const action = useMotivationAction();
  const broken = !!streak.broken_on;
  const brokeDay = streak.broken_on ? format(parseISO(streak.broken_on), "EEE") : "";

  const repair = () =>
    action.mutate(
      { action: "repair" },
      {
        onSuccess: () => toast.success("Streak repaired"),
        onError: (err) => toast.error(failMessage(err)),
      },
    );

  return (
    <Section label="Streak" title={weekLine(streak)} className={cn("flex flex-col gap-6", className)}>
      <ol className="flex gap-2" aria-label="This week">
        {streak.week.days.map((d, i) => (
          <li
            key={d.date}
            className={cn(
              "flex h-12 w-10 flex-col items-center justify-between border py-1.5",
              d.today ? "border-foreground" : "border-transparent",
            )}
            aria-label={`${format(parseISO(d.date), "EEEE")}: ${d.future ? "ahead" : d.active ? "active" : d.today ? "not yet" : "missed"}`}
          >
            <span className="label-caps text-[0.625rem]" aria-hidden>
              {DAY[i]}
            </span>
            <span
              className={cn("font-mono text-base leading-none", d.active ? "text-foreground" : "text-[var(--ash)]")}
              aria-hidden
            >
              {d.active ? "■" : d.future || d.today ? "·" : "□"}
            </span>
          </li>
        ))}
      </ol>

      {streak.days > 0 ? (
        <div className="flex flex-col gap-2">
          <div className="flex items-baseline gap-1.5">
            <span className="numeral text-5xl">{streak.days}</span>
            <span className="text-sm font-medium text-muted-foreground">{streak.days === 1 ? "day" : "days"}</span>
          </div>
          <div className="text-xs text-muted-foreground">
            longest {streak.longest} · {plural(streak.weeks, "week")}
          </div>
        </div>
      ) : (
        <p className="max-w-[40ch] text-sm text-muted-foreground">
          {streak.longest ? `Longest ${streak.longest}. One item today restarts it.` : "One item today starts it."}
        </p>
      )}

      {broken && streak.repair_available && (
        <Notice title={`Streak broke on ${brokeDay}.`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>Repair it (one per 14 days).</span>
            <button type="button" onClick={repair} disabled={action.isPending} className={smallSolid}>
              Repair
            </button>
          </div>
        </Notice>
      )}
      {broken && !streak.repair_available && streak.days > 0 && (
        <p className="text-sm text-muted-foreground">
          Longest {streak.longest}, current {streak.days}. One item today restarts it.
        </p>
      )}
    </Section>
  );
}
