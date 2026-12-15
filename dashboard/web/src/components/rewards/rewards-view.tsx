"use client";

import { useMemo, useState } from "react";
import { Award, Flame, Zap } from "lucide-react";
import { ErrorState, LoadingBlock, PageHeader } from "@/components/swiss";
import { Bar, Chip, CountUp, Panel, PanelHeader, Stagger, StaggerItem, motion, LayoutGroup } from "@/components/kit";
import { Carousel } from "@/components/kit/carousel";
import { POINT_KIND_LABEL, fmtMultiplier } from "@/lib/format";
import { useOverview, useRewards } from "@/lib/queries";
import type { BadgeGroup, PointKind, Rewards } from "@/lib/types";
import { cn } from "@/lib/utils";
import { BadgeTile, CommitsCard, KIND_ICON, Ledger, LevelRing, LoginStrip, LoopCard } from "./parts";
import { Shop } from "./shop";

const GROUPS: { id: BadgeGroup | "all"; label: string }[] = [
  { id: "all", label: "All" },
  { id: "work", label: "Work" },
  { id: "review", label: "Review" },
  { id: "quiz", label: "Quiz" },
  { id: "streak", label: "Streak" },
  { id: "focus", label: "Focus" },
  { id: "code", label: "Code" },
  { id: "level", label: "Level" },
];

function Hero({ rewards, streak }: { rewards: Rewards; streak: number }) {
  const { level, login } = rewards;
  return (
    <Panel className="col-span-12 overflow-hidden xl:col-span-8" pad={false}>
      <div className="dot-grid flex flex-col gap-6 p-6 sm:flex-row sm:items-center sm:p-8">
        <LevelRing rewards={rewards} size={148} />
        <div className="min-w-0 flex-1">
          <div className="label-caps flex items-center gap-2">
            <Zap className="size-3.5 text-cherry" />
            {level.title} · next {level.next_title === level.title ? `level ${level.level + 1}` : level.next_title}
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <CountUp value={rewards.xp} className="numeral text-6xl" />
            <span className="text-lg font-medium text-muted-foreground">XP</span>
          </div>
          <Bar value={level.into} max={level.need} tone="cherry" thick className="mt-4 max-w-md" label="Progress to next level" />
          <div className="mt-2 text-sm text-muted-foreground">
            {level.into} of {level.need} · {level.to_next} XP to level {level.level + 1}
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <Chip tone="cherry" icon={<Flame className="size-3.5" />}>
              {streak} day study streak
            </Chip>
            <Chip tone={login.multiplier > 1 ? "cherry" : "neutral"}>Combo {fmtMultiplier(login.multiplier)}</Chip>
            <Chip tone="ocean">+{rewards.today.points} XP today</Chip>
            <Chip>{rewards.balance} to spend</Chip>
          </div>
        </div>
      </div>
    </Panel>
  );
}

function Sources({ rewards, className }: { rewards: Rewards; className?: string }) {
  const rows = (Object.keys(rewards.sources) as PointKind[]).map((k) => ({ kind: k, points: rewards.sources[k] })).sort((a, b) => b.points - a.points);
  const peak = Math.max(1, ...rows.map((r) => r.points));
  return (
    <Panel className={className}>
      <PanelHeader label="XP sources" title={`${rewards.xp} lifetime`} />
      <ul className="flex flex-col gap-3.5">
        {rows.map((r) => {
          const Icon = KIND_ICON[r.kind];
          return (
            <li key={r.kind} className="flex items-center gap-3">
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-paper text-graphite">
                <Icon className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="font-medium">{POINT_KIND_LABEL[r.kind]}</span>
                  <span className="font-mono tabular-nums text-muted-foreground">{r.points}</span>
                </span>
                <Bar value={r.points} max={peak} tone={r.kind === "login" || r.kind === "commit" ? "ocean" : "cherry"} className="mt-1.5" label={POINT_KIND_LABEL[r.kind]} />
              </span>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

function Badges({ rewards }: { rewards: Rewards }) {
  const [group, setGroup] = useState<BadgeGroup | "all">("all");
  const unlocked = rewards.badges.filter((b) => b.unlocked).length;
  const shown = useMemo(() => {
    const list = group === "all" ? rewards.badges : rewards.badges.filter((b) => b.group === group);
    return [...list].sort((a, b) => Number(b.unlocked) - Number(a.unlocked) || b.value / b.target - a.value / a.target);
  }, [group, rewards.badges]);
  return (
    <Panel className="col-span-12">
      <PanelHeader
        label="Badges"
        title={`${unlocked} of ${rewards.badges.length} unlocked`}
        icon={<Award className="size-4 text-cherry" />}
      />
      <LayoutGroup>
        <div role="tablist" aria-label="Badge group" className="no-scrollbar mb-5 flex gap-1 overflow-x-auto">
          {GROUPS.map((g) => (
            <button
              key={g.id}
              type="button"
              role="tab"
              aria-selected={group === g.id}
              onClick={() => setGroup(g.id)}
              className={cn("relative h-8 shrink-0 rounded-full px-3.5 text-xs font-medium transition-colors", group === g.id ? "text-background" : "text-muted-foreground hover:text-foreground")}
            >
              {group === g.id && <motion.span layoutId="badge-tab" className="absolute inset-0 rounded-full bg-foreground" transition={{ type: "spring", stiffness: 400, damping: 32 }} />}
              <span className="relative">{g.label}</span>
            </button>
          ))}
        </div>
      </LayoutGroup>
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
        {shown.map((b) => (
          <li key={b.id} className="min-w-0">
            <BadgeTile badge={b} />
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function NextUp({ rewards }: { rewards: Rewards }) {
  const close = rewards.badges
    .filter((b) => !b.unlocked)
    .sort((a, b) => b.value / b.target - a.value / a.target)
    .slice(0, 8);
  if (!close.length) return null;
  return (
    <StaggerItem className="col-span-12">
      <Carousel
        label="Closest badges"
        header={
          <div className="flex items-baseline gap-3">
            <h2 className="label-caps text-foreground">Closest badges</h2>
            <span className="text-sm text-muted-foreground">What to aim at next</span>
          </div>
        }
        slideClassName="basis-[70%] sm:basis-[38%] lg:basis-[28%] xl:basis-[22%]"
      >
        {close.map((b) => (
          <BadgeTile key={b.id} badge={b} />
        ))}
      </Carousel>
    </StaggerItem>
  );
}

export function RewardsView() {
  const rewards = useRewards();
  const overview = useOverview();
  const header = (
    <PageHeader
      kicker="Rewards"
      title="Rewards"
      description="XP from finished work, a daily check-in, commits and quizzes. Levels, badges and a shop you stock yourself."
    />
  );
  if (rewards.isPending || overview.isPending) {
    return (
      <>
        {header}
        <LoadingBlock rows={6} />
      </>
    );
  }
  if (rewards.isError || overview.isError) {
    return (
      <>
        {header}
        <ErrorState error={rewards.error ?? overview.error} retry={() => (rewards.refetch(), overview.refetch())} />
      </>
    );
  }
  const r = rewards.data;
  const o = overview.data;
  return (
    <>
      {header}
      <Stagger className="grid grid-cols-12 gap-5">
        <Hero rewards={r} streak={o.streak.days} />
        <LoopCard rewards={r} overview={o} className="col-span-12 md:col-span-6 xl:col-span-4" />
        <LoginStrip rewards={r} className="col-span-12 md:col-span-6 xl:col-span-5" />
        <Sources rewards={r} className="col-span-12 md:col-span-6 xl:col-span-3" />
        <CommitsCard rewards={r} className="col-span-12 md:col-span-6 xl:col-span-4" />
        <NextUp rewards={r} />
        <Shop rewards={r} className="col-span-12 xl:col-span-7" />
        <Ledger rows={r.ledger} limit={12} className="col-span-12 xl:col-span-5" />
        <Badges rewards={r} />
      </Stagger>
    </>
  );
}
