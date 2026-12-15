"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CalendarRange } from "lucide-react";
import { Bar, CountUp, Panel, PanelHeader, buttonClass } from "@/components/kit";
import { useMotivationAction } from "@/lib/queries";
import type { WeekPlan } from "@/lib/types";
import { cn } from "@/lib/utils";
import { failMessage } from "@/components/work/work-shared";

const field = "h-10 border-input bg-card shadow-none focus-visible:border-ocean";
const icon = <CalendarRange className="size-4 text-ocean" />;

export function WeekPlanCard({
  weekMinutes,
  plan,
  className,
}: {
  weekMinutes: number;
  plan: WeekPlan;
  className?: string;
}) {
  const action = useMotivationAction();
  const [minutes, setMinutes] = useState("300");
  const [note, setNote] = useState("");
  const done = Math.round(weekMinutes);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const m = Number(minutes);
    if (!Number.isInteger(m) || m < 0 || m > 10080) {
      toast.error("Minutes must be a whole number up to 10080");
      return;
    }
    action.mutate(
      { action: "week", body: { minutes: m, note: note.trim() } },
      {
        onSuccess: () => toast.success(`Week set: ${m} min`),
        onError: (err) => toast.error(failMessage(err)),
      },
    );
  };

  if (plan.prompt) {
    return (
      <Panel className={cn("flex flex-col gap-5", className)}>
        <PanelHeader label="This week" title={plan.fresh_start ? "Fresh start: plan it" : "Plan this week"} icon={icon} className="mb-0" />
        <div className="flex items-baseline gap-1.5">
          <CountUp value={done} className="numeral text-5xl" />
          <span className="text-sm font-medium text-muted-foreground">min so far</span>
        </div>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="week-minutes" className="label-caps">
              Minutes this week
            </Label>
            <Input
              id="week-minutes"
              type="number"
              inputMode="numeric"
              min={0}
              max={10080}
              step={15}
              value={minutes}
              onChange={(e) => setMinutes(e.target.value)}
              className={field}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="week-note" className="label-caps">
              Note <span className="font-normal normal-case tracking-normal">(optional)</span>
            </Label>
            <Input
              id="week-note"
              value={note}
              maxLength={300}
              placeholder="Two builds and the DSA reviews"
              onChange={(e) => setNote(e.target.value)}
              className={field}
            />
          </div>
          <button type="submit" disabled={action.isPending} className={buttonClass("ocean", "md", "self-start")}>
            Set this week
          </button>
        </form>
      </Panel>
    );
  }

  const met = plan.minutes > 0 && done >= plan.minutes;
  return (
    <Panel className={cn("flex flex-col gap-5", className)}>
      <PanelHeader
        label="This week"
        title={met ? "Plan met" : plan.minutes ? `${Math.max(0, plan.minutes - done)} min to go` : undefined}
        icon={icon}
        className="mb-0"
      />
      <div className="flex flex-col gap-3">
        <div className="flex items-baseline gap-1.5">
          <CountUp value={done} className="numeral text-5xl" />
          <span className="text-sm font-medium text-muted-foreground">/ {plan.minutes} min</span>
        </div>
        <Bar value={done} max={plan.minutes} thick tone="ocean" label="Week plan progress" />
        {plan.note && <p className="text-sm text-muted-foreground">{plan.note}</p>}
      </div>
    </Panel>
  );
}
