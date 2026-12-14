"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import {
  ErrorState,
  LoadingBlock,
  Meter,
  Notice,
  PageHeader,
  Stat,
} from "@/components/swiss";
import { minutesByDay } from "@/components/charts/calendar-heatmap";
import { useLiveTimer } from "@/hooks/use-live-timer";
import { useOverview, useSessions } from "@/lib/queries";
import { fmtMinutes } from "@/lib/format";
import type { Overview, TrackSummary } from "@/lib/types";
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

function summary(o: Overview) {
  const { minutes, target, streak } = o.today;
  const left = Math.max(0, Math.ceil(target - minutes));
  const time =
    left > 0
      ? `${fmtMinutes(minutes)} of ${target} min studied, ${left} min to go`
      : `Daily target of ${target} min met`;
  const due = o.due_reviews.length + o.recheck.length;
  const work = due
    ? `${plural(due, "review")} waiting`
    : "nothing due for review";
  const run = streak ? `a ${streak}-day streak` : "no streak yet";
  return `${time}; ${work} and ${run}.`;
}

export function TodayView() {
  const overview = useOverview();
  const sessions = useSessions();
  const { timer } = useLiveTimer();
  const [draft, setDraft] = useState<Draft>({ track: "", topic: "", note: "" });

  const days = useMemo(
    () => minutesByDay(sessions.data ?? []),
    [sessions.data],
  );

  if (overview.isLoading) {
    return (
      <>
        <PageHeader index={1} kicker="Today" title="Today" />
        <LoadingBlock rows={6} />
      </>
    );
  }
  if (overview.error || !overview.data) {
    return (
      <>
        <PageHeader index={1} kicker="Today" title="Today" />
        <ErrorState error={overview.error} retry={() => overview.refetch()} />
      </>
    );
  }

  const o = overview.data;
  const { today } = o;
  const left = Math.max(0, Math.ceil(today.target - today.minutes));
  const met = today.minutes >= today.target;

  const study = (t: TrackSummary) => {
    setDraft({ track: t.track, topic: t.next?.topic ?? "", note: "" });
    requestAnimationFrame(() => {
      const el = document.getElementById("timer-start");
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      el?.focus({ preventScroll: true });
    });
  };

  return (
    <>
      <PageHeader
        index={1}
        kicker="Today"
        title={format(parseISO(today.date), "EEEE, d MMMM")}
        description={summary(o)}
      />

      {o.warnings > 0 && (
        <Notice
          title={`${plural(o.warnings, "bank warning")}`}
          className="mb-12"
        >
          Some quiz banks did not load cleanly.{" "}
          <Link
            href="/health/"
            className="font-medium text-foreground underline underline-offset-4"
          >
            Review them in Health
          </Link>
          .
        </Notice>
      )}

      <div className="grid grid-cols-12 gap-x-6 gap-y-16">
        {o.plan && <PlanCard plan={o.plan} timerActive={!!timer?.active && timer.phase !== "break"} />}
        <UpNext plan={o.plan} />
        <StreakCard streak={o.streak} className="col-span-12 md:col-span-6 xl:col-span-4" />
        <ScoreCard score={o.score} assisted={o.assisted} className="col-span-12 md:col-span-6 xl:col-span-4" />
        <WeekPlanCard weekMinutes={today.week_minutes} plan={o.week_plan} className="col-span-12 md:col-span-6 xl:col-span-4" />
        <SessionTimer draft={draft} setDraft={setDraft} />
        <section
          aria-label="Today at a glance"
          className="col-span-12 grid grid-cols-12 gap-x-6 gap-y-10 border-t border-foreground pt-4"
        >
          <div className="col-span-12 flex flex-col gap-4 md:col-span-6 xl:col-span-4">
            <Stat
              label="Studied today"
              value={Math.round(today.minutes)}
              unit={`/ ${today.target} min`}
              size="xl"
            />
            <Meter
              value={today.minutes}
              max={today.target}
              thick
              className="h-3"
            />
            <div className="text-sm font-medium">
              {met ? "Target met" : `${left} min to go`}
            </div>
          </div>
          <Stat
            className="col-span-6 md:col-span-3 xl:col-span-2"
            label="Blocks today"
            value={today.blocks}
            unit={today.blocks === 1 ? "block" : "blocks"}
            hint={today.blocks ? "Completed focus blocks" : "No focus block finished yet"}
          />
          <Stat
            className="col-span-6 md:col-span-3 xl:col-span-2"
            label="This week"
            value={(today.week_minutes / 60).toFixed(1)}
            unit="h"
            hint={fmtMinutes(today.week_minutes)}
          />
          <Stat
            className="col-span-6 md:col-span-3 xl:col-span-2"
            label="Reviews due"
            value={o.due_reviews.length}
            hint={
              o.recheck.length
                ? `+ ${plural(o.recheck.length, "re-check")}`
                : "No re-checks"
            }
          />
        </section>

        <DueReviews items={o.due_reviews} />
        <Rechecks items={o.recheck} />

        <TracksOverview
          tracks={o.tracks}
          onStudy={study}
          timerActive={!!timer?.active}
        />

        <StudyHeatmap
          days={days}
          target={today.target}
          loading={sessions.isLoading}
        />
        <FortnightChart
          days={days}
          target={today.target}
          loading={sessions.isLoading}
        />
      </div>
    </>
  );
}
