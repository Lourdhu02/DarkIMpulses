"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import { Flame, Play, Repeat, Timer, Zap } from "lucide-react";
import { ErrorState, LoadingBlock, Notice, PageHeader } from "@/components/swiss";
import { Chip, CountUp, Panel, Ring, Stagger, StaggerItem, buttonClass } from "@/components/kit";
import { minutesByDay } from "@/components/charts/calendar-heatmap";
import { LevelCard, LoopCard } from "@/components/rewards/parts";
import { useLiveTimer } from "@/hooks/use-live-timer";
import { useAuth, useOverview, useRewards, useSessions } from "@/lib/queries";
import { fmtMinutes } from "@/lib/format";
import type { Overview, TrackSummary } from "@/lib/types";
import { cn } from "@/lib/utils";
import { SessionTimer, type Draft } from "./session-timer";
import { UpNext } from "./up-next";
import { PlanCard } from "./plan-card";
import { StreakCard } from "./streak-card";
import { ScoreCard } from "./score-card";
import { WeekPlanCard } from "./week-plan";
import { DueReviews, Rechecks } from "./reviews";
import { TracksOverview } from "./tracks-overview";
import { FortnightChart, StudyHeatmap } from "./study-charts";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function greeting() {
  const h = new Date().getHours();
  return h < 5 ? "Late session" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

function focusTimer() {
  const el = document.getElementById("timer-start");
  el?.scrollIntoView({ behavior: "smooth", block: "center" });
  el?.focus({ preventScroll: true });
}

function Tile({
  icon,
  label,
  value,
  unit,
  hint,
  tone,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  unit?: string;
  hint: string;
  tone?: "cherry";
}) {
  return (
    <div className={cn("rounded-xl border p-3.5", tone === "cherry" ? "border-cherry-line bg-cherry-soft" : "border-border bg-paper")}>
      <div className="label-caps flex items-center gap-1.5">
        {icon}
        {label}
      </div>
      <div className="mt-2 flex items-baseline gap-1">
        <CountUp value={value} decimals={Number.isInteger(value) ? 0 : 1} className="numeral text-3xl" />
        {unit && <span className="text-xs font-medium text-muted-foreground">{unit}</span>}
      </div>
      <div className="mt-1 truncate text-xs text-muted-foreground">{hint}</div>
    </div>
  );
}

function Hero({ o, name, running, className }: { o: Overview; name: string; running: boolean; className?: string }) {
  const { today } = o;
  const left = Math.max(0, Math.ceil(today.target - today.minutes));
  const met = today.minutes >= today.target;
  const due = o.due_reviews.length + o.recheck.length;
  return (
    <Panel className={cn("dot-grid flex flex-col gap-6 lg:flex-row lg:items-center", className)}>
      <div className="flex items-center gap-5">
        <Ring value={today.minutes} max={today.target} size={148} stroke={12} tone="ocean" label={`${Math.round(today.minutes)} of ${today.target} minutes studied today`}>
          <CountUp value={Math.round(today.minutes)} className="numeral text-4xl" />
          <span className="mt-0.5 text-[0.6875rem] font-medium text-muted-foreground">of {today.target} min</span>
        </Ring>
        <div className="min-w-0 lg:hidden">
          <div className="label-caps">{format(parseISO(today.date), "EEEE, d MMM")}</div>
          <div className="mt-1 text-xl font-semibold tracking-[-0.02em]">{met ? "Target met" : `${left} min to go`}</div>
        </div>
      </div>
      <div className="min-w-0 flex-1">
        <div className="hidden lg:block">
          <div className="label-caps">{format(parseISO(today.date), "EEEE, d MMMM")}</div>
          <h1 className="mt-2 text-[clamp(1.5rem,2.4vw,2.125rem)] font-semibold leading-[1.1] tracking-[-0.03em]">
            {greeting()}
            {name ? `, ${name}` : ""}.
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {met ? `Daily target met with ${fmtMinutes(today.minutes)}.` : `${left} min left on today's ${today.target} min target.`}{" "}
            {due ? `${plural(due, "review")} waiting.` : "Nothing due for review."}
          </p>
        </div>
        <div className="mt-0 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:mt-5">
          <Tile icon={<Timer className="size-3.5 text-ocean" />} label="Blocks" value={today.blocks} hint="Focus blocks" />
          <Tile icon={<Zap className="size-3.5 text-ocean" />} label="Week" value={Math.round((today.week_minutes / 60) * 10) / 10} unit="h" hint={fmtMinutes(today.week_minutes)} />
          <Tile icon={<Flame className="size-3.5 text-cherry" />} label="Streak" value={o.streak.days} unit={o.streak.days === 1 ? "day" : "days"} hint={`Longest ${o.streak.longest}`} />
          <Tile
            icon={<Repeat className={cn("size-3.5", due ? "text-cherry" : "text-steel")} />}
            label="Due"
            value={due}
            hint={o.recheck.length ? `${plural(o.recheck.length, "re-check")} in it` : "To review"}
            tone={due ? "cherry" : undefined}
          />
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <button type="button" onClick={focusTimer} className={buttonClass("ocean", "lg")}>
            <Play className="size-4" />
            {running ? "Go to the running block" : "Start a focus block"}
          </button>
          <Link href="/work/" className={buttonClass("outline", "lg")}>
            Browse work
          </Link>
          {met && <Chip tone="ocean">Target met</Chip>}
        </div>
      </div>
    </Panel>
  );
}

export function TodayView() {
  const overview = useOverview();
  const sessions = useSessions();
  const rewards = useRewards();
  const auth = useAuth();
  const { timer } = useLiveTimer();
  const [draft, setDraft] = useState<Draft>({ track: "", topic: "", note: "" });

  const days = useMemo(() => minutesByDay(sessions.data ?? []), [sessions.data]);

  if (overview.isLoading) {
    return (
      <>
        <PageHeader kicker="Today" title="Today" />
        <LoadingBlock rows={6} />
      </>
    );
  }
  if (overview.error || !overview.data) {
    return (
      <>
        <PageHeader kicker="Today" title="Today" />
        <ErrorState error={overview.error} retry={() => overview.refetch()} />
      </>
    );
  }

  const o = overview.data;
  const { today } = o;
  const r = rewards.data;
  const name = (auth.data?.user?.name ?? "").trim().split(/\s+/)[0] ?? "";
  const focusActive = !!timer?.active && timer.phase !== "break";

  const study = (t: TrackSummary) => {
    setDraft({ track: t.track, topic: t.next?.topic ?? "", note: "" });
    requestAnimationFrame(focusTimer);
  };

  return (
    <>
      <h1 className="sr-only lg:hidden">Today</h1>
      {o.warnings > 0 && (
        <Notice title={plural(o.warnings, "bank warning")} className="mb-5">
          Some quiz banks did not load cleanly.{" "}
          <Link href="/health/" className="font-medium text-ocean-deep underline underline-offset-4">
            Review them in Health
          </Link>
          .
        </Notice>
      )}

      <Stagger className="grid grid-cols-12 gap-5">
        <Hero o={o} name={name} running={focusActive} className="col-span-12 xl:col-span-8" />
        {r ? (
          <LevelCard rewards={r} className="col-span-12 md:col-span-6 xl:col-span-4" />
        ) : (
          <Panel className="col-span-12 md:col-span-6 xl:col-span-4">
            <LoadingBlock rows={3} />
          </Panel>
        )}

        {o.plan && <PlanCard plan={o.plan} timerActive={focusActive} className="col-span-12" />}

        <StaggerItem className="col-span-12 min-w-0">
          <UpNext plan={o.plan} />
        </StaggerItem>

        <StaggerItem className="col-span-12 min-w-0 xl:col-span-8">
          <SessionTimer draft={draft} setDraft={setDraft} className="h-full" />
        </StaggerItem>
        {r ? (
          <LoopCard rewards={r} overview={o} className="col-span-12 md:col-span-6 xl:col-span-4" />
        ) : (
          <Panel className="col-span-12 md:col-span-6 xl:col-span-4">
            <LoadingBlock rows={4} />
          </Panel>
        )}

        <StreakCard streak={o.streak} className="col-span-12 md:col-span-6 xl:col-span-4" />
        <ScoreCard score={o.score} assisted={o.assisted} className="col-span-12 md:col-span-6 xl:col-span-4" />
        <WeekPlanCard weekMinutes={today.week_minutes} plan={o.week_plan} className="col-span-12 md:col-span-6 xl:col-span-4" />

        <DueReviews items={o.due_reviews} className="col-span-12 lg:col-span-7" />
        <Rechecks items={o.recheck} className="col-span-12 lg:col-span-5" />

        <StaggerItem className="col-span-12 min-w-0">
          <TracksOverview tracks={o.tracks} onStudy={study} timerActive={!!timer?.active} />
        </StaggerItem>

        <StaggerItem className="col-span-12 min-w-0 xl:col-span-7">
          <StudyHeatmap days={days} target={today.target} loading={sessions.isLoading} className="h-full" />
        </StaggerItem>
        <StaggerItem className="col-span-12 min-w-0 xl:col-span-5">
          <FortnightChart days={days} target={today.target} loading={sessions.isLoading} className="h-full" />
        </StaggerItem>
      </Stagger>
    </>
  );
}
