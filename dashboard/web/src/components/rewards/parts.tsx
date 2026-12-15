"use client";

import Link from "next/link";
import { format, parseISO } from "date-fns";
import {
  Check,
  CircleDollarSign,
  Flame,
  GitCommitHorizontal,
  GraduationCap,
  Hammer,
  Lock,
  LogIn,
  Repeat,
  Timer,
  Zap,
} from "lucide-react";
import { Bar, Chip, CountUp, Panel, PanelHeader, Ring, motion, EASE } from "@/components/kit";
import { POINT_KIND_LABEL, fmtMultiplier, fmtShortDate, trackName } from "@/lib/format";
import type { Badge, BadgeGroup, LedgerRow, Overview, PointKind, Rewards } from "@/lib/types";
import { cn } from "@/lib/utils";

export const BADGE_ICON: Record<BadgeGroup, React.ComponentType<{ className?: string }>> = {
  work: Hammer,
  review: Repeat,
  quiz: GraduationCap,
  streak: Flame,
  focus: Timer,
  code: GitCommitHorizontal,
  level: Zap,
};

export const KIND_ICON: Record<PointKind, React.ComponentType<{ className?: string }>> = {
  item: Hammer,
  review: Repeat,
  quiz: GraduationCap,
  login: LogIn,
  commit: GitCommitHorizontal,
};

export function BadgeTile({ badge, compact }: { badge: Badge; compact?: boolean }) {
  const Icon = BADGE_ICON[badge.group];
  const pct = badge.target ? Math.round((100 * badge.value) / badge.target) : 0;
  return (
    <motion.div
      whileHover={{ y: -3 }}
      transition={{ duration: 0.2, ease: EASE }}
      className={cn(
        "flex h-full min-w-0 flex-col gap-3 rounded-xl border p-4",
        badge.unlocked ? "border-cherry-line bg-card glow-cherry" : "border-border bg-paper/60",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <span
          className={cn(
            "grid size-10 shrink-0 place-items-center rounded-full",
            badge.unlocked ? "bg-cherry text-white" : "bg-mist text-steel",
          )}
        >
          {badge.unlocked ? <Icon className="size-5" /> : <Lock className="size-4" />}
        </span>
        {badge.unlocked ? (
          <Chip tone="cherry">{badge.unlocked_on ? fmtShortDate(badge.unlocked_on) : "Unlocked"}</Chip>
        ) : (
          <span className="font-mono text-xs tabular-nums text-muted-foreground">
            {badge.value}/{badge.target}
          </span>
        )}
      </div>
      <div className="min-w-0">
        <div className={cn("truncate text-sm font-semibold", !badge.unlocked && "text-graphite")}>{badge.title}</div>
        {!compact && <div className="mt-0.5 text-xs leading-snug text-muted-foreground">{badge.description}</div>}
      </div>
      {!badge.unlocked && <Bar value={pct} tone="cherry" className="mt-auto" label={`${badge.title} progress`} />}
    </motion.div>
  );
}

export function LevelRing({ rewards, size = 96 }: { rewards: Rewards; size?: number }) {
  const { level } = rewards;
  return (
    <Ring value={level.into} max={level.need} size={size} stroke={Math.round(size / 11)} tone="cherry" label={`Level ${level.level}`}>
      <div>
        <div className="label-caps text-[0.5625rem] leading-none">Level</div>
        <div className="numeral mt-1 text-3xl">{level.level}</div>
      </div>
    </Ring>
  );
}

export function LevelCard({ rewards, className, href = "/rewards/" }: { rewards: Rewards; className?: string; href?: string }) {
  const { level, login } = rewards;
  return (
    <Panel className={className} href={href}>
      <PanelHeader
        label="Level"
        title={level.title}
        icon={<Zap className="size-4 text-cherry" />}
        actions={<Chip tone="cherry">+{rewards.today.points} today</Chip>}
      />
      <div className="flex items-center gap-5">
        <LevelRing rewards={rewards} />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-1.5">
            <CountUp value={rewards.xp} className="numeral text-4xl" />
            <span className="text-sm font-medium text-muted-foreground">XP</span>
          </div>
          <Bar value={level.into} max={level.need} tone="cherry" thick className="mt-3" label="Progress to next level" />
          <div className="mt-2 text-xs text-muted-foreground">
            {level.to_next} XP to level {level.level + 1}
          </div>
        </div>
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        <Chip tone={login.multiplier > 1 ? "cherry" : "neutral"} title="Check-in combo on item, review and quiz points">
          Combo {fmtMultiplier(login.multiplier)}
        </Chip>
        <Chip icon={<CircleDollarSign className="size-3.5" />} title="Points you can spend in the shop">
          {rewards.balance} to spend
        </Chip>
      </div>
    </Panel>
  );
}

function LoopRow({ done, label, value, hint }: { done: boolean; label: string; value: string; hint?: string }) {
  return (
    <li className="flex items-center gap-3 py-2.5">
      <span
        className={cn(
          "grid size-6 shrink-0 place-items-center rounded-full border transition-colors",
          done ? "border-ocean bg-ocean text-white" : "border-input bg-card text-transparent",
        )}
      >
        <Check className="size-3.5" strokeWidth={3} />
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn("block truncate text-sm font-medium", done && "text-muted-foreground line-through decoration-ash")}>{label}</span>
        {hint && <span className="block truncate text-xs text-muted-foreground">{hint}</span>}
      </span>
      <span className={cn("shrink-0 font-mono text-xs tabular-nums", done ? "text-ocean-deep" : "text-muted-foreground")}>{value}</span>
    </li>
  );
}

export function LoopCard({ rewards, overview, className }: { rewards: Rewards; overview: Overview; className?: string }) {
  const c = rewards.today.counts;
  const work = c.item + c.review;
  const rows = [
    { done: rewards.login.checked_today, label: "Check in", value: `+${rewards.login.bonus_today || rewards.login.next_bonus}`, hint: `Day ${Math.max(1, rewards.login.streak)} in a row` },
    { done: overview.today.blocks > 0, label: "One focus block", value: `${overview.today.blocks} done`, hint: `${Math.round(overview.today.minutes)} of ${overview.today.target} min` },
    { done: work > 0, label: "Finish one item", value: work ? `${work} done` : "×2 unassisted", hint: "Difficulty and review step set the points" },
    ...(rewards.commits.available
      ? [{ done: c.commit > 0 || rewards.commits.today > 0, label: "Commit your work", value: `+${rewards.commits.points_each} each`, hint: `${rewards.commits.today} today, first ${rewards.commits.daily_cap} count` }]
      : []),
  ];
  const done = rows.filter((r) => r.done).length;
  return (
    <Panel className={className}>
      <PanelHeader
        label="Today's loop"
        title={`${done} of ${rows.length}`}
        icon={<Repeat className="size-4 text-ocean" />}
        actions={<Chip tone={done === rows.length ? "ocean" : "neutral"}>{done === rows.length ? "Closed" : `+${rewards.today.points} XP`}</Chip>}
      />
      <ul className="divide-y divide-border">
        {rows.map((r) => (
          <LoopRow key={r.label} {...r} />
        ))}
      </ul>
    </Panel>
  );
}

export function LoginStrip({ rewards, className }: { rewards: Rewards; className?: string }) {
  const { login } = rewards;
  return (
    <Panel className={className}>
      <PanelHeader
        label="Check-in"
        title={`${login.total_days} ${login.total_days === 1 ? "day" : "days"} in total`}
        icon={<LogIn className="size-4 text-cherry" />}
        actions={<Chip tone="cherry">Combo {fmtMultiplier(login.multiplier)}</Chip>}
      />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-baseline gap-1.5">
          <CountUp value={login.streak} className="numeral text-5xl" />
          <span className="text-sm font-medium text-muted-foreground">{login.streak === 1 ? "day" : "days"} in a row</span>
        </div>
        <div className="text-right text-xs text-muted-foreground">
          <div>
            Today <span className="font-semibold text-foreground">+{login.bonus_today}</span> · tomorrow +{login.next_bonus}
          </div>
          <div>
            Longest {login.longest} · next combo {fmtMultiplier(login.next_multiplier)} (max {fmtMultiplier(login.max_multiplier)})
          </div>
        </div>
      </div>
      <ol className="mt-5 grid grid-cols-14 gap-1.5" aria-label="Last 14 days">
        {login.days.map((d, i) => (
          <motion.li
            key={d.date}
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.3, ease: EASE, delay: i * 0.025 }}
            title={`${format(parseISO(d.date), "EEE d MMM")}: ${d.checked ? "checked in" : "missed"}`}
            className={cn(
              "flex aspect-square items-center justify-center rounded-md text-[0.625rem] font-semibold",
              d.checked ? "bg-cherry text-white" : "bg-mist text-steel",
              d.today && "ring-2 ring-cherry ring-offset-2 ring-offset-card",
            )}
          >
            {format(parseISO(d.date), "d")}
          </motion.li>
        ))}
      </ol>
      <p className="mt-4 text-xs text-muted-foreground">
        Opening the app once a day keeps the combo. Miss a day and it returns to {fmtMultiplier(1)}.
      </p>
    </Panel>
  );
}

export function Ledger({ rows, className, limit }: { rows: LedgerRow[]; className?: string; limit?: number }) {
  const shown = limit ? rows.slice(0, limit) : rows;
  return (
    <Panel className={className}>
      <PanelHeader label="Points ledger" title="Most recent first" icon={<Zap className="size-4 text-cherry" />} />
      {shown.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nothing earned yet. Finish an item or a focus block.</p>
      ) : (
        <ul className="divide-y divide-border">
          {shown.map((r, i) => {
            const Icon = KIND_ICON[r.kind] ?? Zap;
            return (
              <li key={`${r.day}-${r.kind}-${r.item}-${i}`} className="flex items-center gap-3 py-2.5">
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-paper text-graphite">
                  <Icon className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{r.detail || POINT_KIND_LABEL[r.kind]}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {fmtShortDate(r.day)} · {POINT_KIND_LABEL[r.kind]}
                    {r.track ? ` · ${trackName(r.track)}` : ""}
                    {r.bonus > 0 ? ` · combo +${r.bonus}` : ""}
                  </span>
                </span>
                <span className="shrink-0 font-mono text-sm font-semibold tabular-nums text-cherry-deep">+{r.points}</span>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

export function CommitsCard({ rewards, className }: { rewards: Rewards; className?: string }) {
  const { commits } = rewards;
  return (
    <Panel className={className}>
      <PanelHeader
        label="Commits"
        title={commits.available ? `${commits.total} counted` : "Repository not found"}
        icon={<GitCommitHorizontal className="size-4 text-ocean" />}
        actions={<Chip tone={commits.capped_today ? "cherry" : "ocean"}>{commits.today} today</Chip>}
      />
      {!commits.available && commits.total === 0 ? (
        <p className="text-sm text-muted-foreground">
          The server reads the local git log when it runs from inside the repository. Nothing leaves this machine.
        </p>
      ) : (
        <>
          <div className="flex items-baseline gap-6">
            <div className="flex items-baseline gap-1.5">
              <CountUp value={commits.week} className="numeral text-4xl" />
              <span className="text-sm font-medium text-muted-foreground">this week</span>
            </div>
            <span className="text-xs text-muted-foreground">
              +{commits.points_each} each, first {commits.daily_cap} a day
            </span>
          </div>
          <ul className="mt-4 divide-y divide-border">
            {commits.recent.slice(0, 5).map((c) => (
              <li key={c.hash} className="flex items-center gap-3 py-2 text-sm">
                <span className="shrink-0 rounded-md bg-paper px-1.5 py-0.5 font-mono text-xs text-graphite">{c.hash}</span>
                <span className="min-w-0 flex-1 truncate">{c.subject}</span>
                <span className="shrink-0 font-mono text-xs tabular-nums text-muted-foreground">
                  {fmtShortDate(c.day)} · {c.points ? `+${c.points}` : "cap"}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Panel>
  );
}

export function RewardsLink({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <Link href="/rewards/" className={cn("text-xs font-medium text-ocean-deep underline-offset-4 hover:underline", className)}>
      {children}
    </Link>
  );
}
