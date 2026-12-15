"use client";

import Link from "next/link";
import { useMemo } from "react";
import {
  ArrowRight,
  Award,
  BookCheck,
  CalendarCheck,
  Clock,
  Flame,
  GitCommitHorizontal,
  GraduationCap,
  Repeat,
  Timer,
  Zap,
} from "lucide-react";
import { CalendarHeatmap, minutesByDay } from "@/components/charts/calendar-heatmap";
import { Bar, Chip, CountUp, Panel, PanelHeader, StaggerItem } from "@/components/kit";
import { Carousel } from "@/components/kit/carousel";
import { BadgeTile, Ledger, LoginStrip } from "@/components/rewards/parts";
import { LoadingBlock } from "@/components/swiss";
import { useOverview, useSessions, useWork } from "@/lib/queries";
import { fmtMultiplier, trackName, workHref } from "@/lib/format";
import type { Rewards } from "@/lib/types";
import { cn } from "@/lib/utils";

function Tile({
  icon,
  label,
  value,
  decimals = 0,
  unit,
  hint,
  tone = "neutral",
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  decimals?: number;
  unit?: string;
  hint: string;
  tone?: "neutral" | "cherry" | "ocean";
}) {
  return (
    <div
      className={cn(
        "lift flex flex-col gap-2 rounded-xl border p-4",
        tone === "cherry" ? "border-cherry-line bg-cherry-soft" : tone === "ocean" ? "border-ocean-line bg-ocean-soft" : "border-border bg-card",
      )}
    >
      <div className="label-caps flex items-center gap-1.5">
        {icon}
        {label}
      </div>
      <div className="flex items-baseline gap-1">
        <CountUp value={value} decimals={decimals} className="numeral text-4xl" />
        {unit && <span className="text-xs font-medium text-muted-foreground">{unit}</span>}
      </div>
      <div className="truncate text-xs text-muted-foreground">{hint}</div>
    </div>
  );
}

export function StatGrid({ rewards, className }: { rewards: Rewards; className?: string }) {
  const s = rewards.stats;
  const unlocked = rewards.badges.filter((b) => b.unlocked).length;
  return (
    <StaggerItem className={cn("grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6", className)}>
      <Tile icon={<Flame className="size-3.5 text-cherry" />} label="Streak" value={s.streak} unit={s.streak === 1 ? "day" : "days"} hint={`Longest ${s.streak_longest}`} tone="cherry" />
      <Tile
        icon={<CalendarCheck className="size-3.5 text-cherry" />}
        label="Check-ins"
        value={rewards.login.streak}
        unit="in a row"
        hint={`Combo ${fmtMultiplier(rewards.login.multiplier)} · ${rewards.login.total_days} total`}
      />
      <Tile icon={<BookCheck className="size-3.5 text-ocean" />} label="Items done" value={s.items_done} hint={`${s.unassisted} unassisted · ${s.hard_done} hard`} tone="ocean" />
      <Tile icon={<Clock className="size-3.5 text-ocean" />} label="Hours" value={s.hours} decimals={1} unit="h" hint={`${s.sessions} sessions · ${s.blocks} blocks`} />
      <Tile icon={<GraduationCap className="size-3.5 text-ocean" />} label="Quizzes" value={s.quizzes_passed} unit="passed" hint={`${s.perfect_quizzes} perfect · ${s.reviews} reviews`} />
      <Tile
        icon={<GitCommitHorizontal className="size-3.5 text-steel" />}
        label="Commits"
        value={s.commits}
        hint={rewards.commits.available ? `${rewards.commits.today} today` : "No local repo found"}
      />
      <span className="sr-only">
        {unlocked} of {rewards.badges.length} badges unlocked
      </span>
    </StaggerItem>
  );
}

export function BadgeShelf({ rewards, className }: { rewards: Rewards; className?: string }) {
  const unlocked = rewards.badges.filter((b) => b.unlocked);
  const closest = rewards.badges
    .filter((b) => !b.unlocked && b.target > 0)
    .sort((a, b) => b.value / b.target - a.value / a.target)
    .slice(0, Math.max(4, 10 - unlocked.length));
  const shown = [...unlocked.sort((a, b) => (b.unlocked_on ?? "").localeCompare(a.unlocked_on ?? "")), ...closest];
  const header = (
    <div className="flex items-center gap-2.5">
      <span className="grid size-7 place-items-center rounded-md bg-card shadow-card">
        <Award className="size-4 text-cherry" />
      </span>
      <h2 className="label-caps text-foreground">Badges</h2>
      <Chip tone="cherry">
        {unlocked.length} of {rewards.badges.length}
      </Chip>
      <Link href="/rewards/" className="ml-1 inline-flex items-center gap-1 text-xs font-medium text-ocean-deep underline-offset-4 hover:underline">
        All badges <ArrowRight className="size-3" />
      </Link>
    </div>
  );
  return (
    <StaggerItem className={cn("min-w-0", className)}>
      <Carousel label="Badges" header={header} slideClassName="basis-[70%] sm:basis-[40%] lg:basis-[27%] 2xl:basis-[19%]">
        {shown.map((b) => (
          <BadgeTile key={b.id} badge={b} />
        ))}
      </Carousel>
    </StaggerItem>
  );
}

export function TrackProgress({ className }: { className?: string }) {
  const work = useWork();
  const overview = useOverview();
  const mastery = useMemo(() => new Map((overview.data?.tracks ?? []).map((t) => [t.track, t])), [overview.data]);
  return (
    <Panel className={className}>
      <PanelHeader
        label="Tracks"
        title="Work done and quiz mastery"
        icon={<Zap className="size-4 text-ocean" />}
        actions={
          <Link href="/work/" className="inline-flex items-center gap-1 text-xs font-medium text-ocean-deep underline-offset-4 hover:underline">
            Work <ArrowRight className="size-3" />
          </Link>
        }
      />
      {work.isLoading ? (
        <LoadingBlock rows={5} />
      ) : !work.data?.length ? (
        <p className="text-sm text-muted-foreground">No work tracks found yet.</p>
      ) : (
        <ul className="grid grid-cols-1 gap-x-8 gap-y-1 md:grid-cols-2">
          {work.data.map((t) => {
            const done = t.counts.done + t.counts.review_due;
            const quiz = mastery.get(t.track);
            return (
              <li key={t.track}>
                <Link href={workHref(t.track)} className="group -mx-2 block rounded-lg px-2 py-2.5 transition-colors hover:bg-paper">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="truncate text-sm font-semibold group-hover:text-ocean-deep">{trackName(t.track)}</span>
                    <span className="shrink-0 font-mono text-xs tabular-nums text-muted-foreground">
                      {done}/{t.total}
                      {quiz && quiz.total > 0 ? ` · quiz ${Math.round(quiz.mastery)}%` : ""}
                    </span>
                  </div>
                  <Bar value={done} max={Math.max(1, t.total)} tone="ocean" className="mt-2" label={`${trackName(t.track)} items done`} />
                  {t.counts.review_due > 0 && (
                    <div className="mt-1.5 inline-flex items-center gap-1 text-xs text-cherry-deep">
                      <Repeat className="size-3" />
                      {t.counts.review_due} due for review
                    </div>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

export function Activity({ className }: { className?: string }) {
  const sessions = useSessions();
  const overview = useOverview();
  const days = useMemo(() => minutesByDay(sessions.data ?? []), [sessions.data]);
  const active = Object.values(days).filter((m) => m > 0).length;
  return (
    <Panel className={className}>
      <PanelHeader label="Activity" title={`${active} active ${active === 1 ? "day" : "days"}`} icon={<Timer className="size-4 text-ocean" />} />
      {sessions.isLoading ? <LoadingBlock rows={3} /> : <CalendarHeatmap days={days} weeks={30} target={overview.data?.today.target ?? 60} cell={14} gap={4} />}
    </Panel>
  );
}

export function Wallet({ rewards, className }: { rewards: Rewards; className?: string }) {
  return <Ledger rows={rewards.ledger} limit={6} className={className} />;
}

export function CheckIns({ rewards, className }: { rewards: Rewards; className?: string }) {
  return <LoginStrip rewards={rewards} className={className} />;
}
