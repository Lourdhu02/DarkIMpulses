"use client";

import Link from "next/link";
import { useMemo } from "react";
import { addDays, format, isWeekend, startOfWeek } from "date-fns";
import {
  ArrowRight,
  CalendarDays,
  ChartColumnStacked,
  Clock,
  GraduationCap,
  Layers,
  Radar,
  Route,
  ShieldX,
  Shapes,
  Sunrise,
  Target,
  Timer,
  TrendingUp,
} from "lucide-react";
import { CalendarHeatmap, minutesByDay } from "@/components/charts/calendar-heatmap";
import { Bar, CountUp, Panel, PanelHeader, Stagger, StaggerItem, buttonClass } from "@/components/kit";
import { Carousel } from "@/components/kit/carousel";
import { EmptyState, ErrorState, LoadingBlock, PageHeader, Tag } from "@/components/swiss";
import { useAnalytics, useSessions, useSettings } from "@/lib/queries";
import { LEVEL_LABEL, TYPE_LABEL, fmtDate, fmtHours, fmtMinutes, fmtPct, fmtShortDate, pad, quizHref, trackName } from "@/lib/format";
import type { Analytics, Session, Settings } from "@/lib/types";
import { cn } from "@/lib/utils";
import { AccuracyBars } from "./accuracy-bars";
import { OutcomesBar } from "./outcomes-bar";
import { Takeaway, numClass, tdClass, thClass } from "./parts";
import { ScoreTrendChart, typicalPassMark } from "./score-trend-chart";
import { SkillRadar } from "./skill-radar";
import { TimeOfDayGrid, WEEKDAYS, minutesByWeekHour } from "./time-of-day";
import { WeeklyHoursChart } from "./weekly-hours-chart";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function heatTakeaway(days: Record<string, number>, settings: Settings | undefined) {
  const today = new Date();
  const first = addDays(startOfWeek(today, { weekStartsOn: 1 }), -7 * 52);
  let active = 0;
  let met = 0;
  for (let d = first; d <= today; d = addDays(d, 1)) {
    const m = days[format(d, "yyyy-MM-dd")] ?? 0;
    if (m <= 0) continue;
    active += 1;
    const target = settings ? (isWeekend(d) ? settings.target_weekend_min : settings.target_weekday_min) : 60;
    if (m >= target) met += 1;
  }
  if (!active) return "No study logged in the last year yet.";
  return `${plural(active, "active day")} in the last 53 weeks; the daily target was met on ${met} of them.`;
}

function weeklyTakeaway(weeks: Analytics["weeks"]) {
  const totals = weeks.map((w) => Object.values(w.hours).reduce((a, b) => a + b, 0));
  const now = totals.at(-1) ?? 0;
  const prev = totals.at(-2) ?? 0;
  const diff = now - prev;
  const avg = totals.reduce((a, b) => a + b, 0) / Math.max(totals.length, 1);
  const change = Math.abs(diff) < 0.05 ? "level with last week" : `${diff > 0 ? "up" : "down"} ${fmtHours(Math.abs(diff))} on last week`;
  return `${fmtHours(now)} so far this week, ${change}. Twelve-week average: ${fmtHours(avg)} a week.`;
}

function trendTakeaway(trend: Analytics["trend"]) {
  const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const last = trend.slice(-10).map((p) => p.score);
  const before = trend.slice(-20, -10).map((p) => p.score);
  const passed = trend.filter((p) => p.passed).length;
  const head = `${passed} of the last ${trend.length} graded attempts passed.`;
  if (!before.length) return `${head} Average score ${Math.round(mean(last))}%.`;
  const diff = mean(last) - mean(before);
  return `${head} Last 10 average ${Math.round(mean(last))}%, ${diff >= 0 ? "up" : "down"} ${Math.abs(diff).toFixed(1)} points on the 10 before.`;
}

function radarTakeaway(radar: Analytics["radar"]) {
  const withTopics = radar.filter((r) => r.total > 0);
  if (!withTopics.length) return "No topic banks found yet, so there is nothing to master.";
  const sorted = [...withTopics].sort((a, b) => b.mastery - a.mastery);
  const best = sorted[0];
  const worst = sorted.at(-1)!;
  if (best.mastery === 0) return "No topics passed yet in any track.";
  return `Strongest: ${trackName(best.track)} at ${fmtPct(best.mastery)}. Weakest: ${trackName(worst.track)} at ${fmtPct(worst.mastery)}.`;
}

function accuracyTakeaway(rows: { label: string; accuracy: number | null }[]) {
  const known = rows.filter((r): r is { label: string; accuracy: number } => r.accuracy !== null);
  if (!known.length) return "No graded answers yet.";
  const low = known.reduce((a, b) => (b.accuracy < a.accuracy ? b : a));
  const high = known.reduce((a, b) => (b.accuracy > a.accuracy ? b : a));
  if (low === high) return `${low.label}: ${fmtPct(low.accuracy)} of marks earned.`;
  return `Best at ${high.label.toLowerCase()} (${fmtPct(high.accuracy)}), weakest at ${low.label.toLowerCase()} (${fmtPct(low.accuracy)}).`;
}

function paceTakeaway(pace: Analytics["pace"]) {
  const projected = pace.filter((p) => p.total && p.finish && p.weeks_left !== 0).sort((a, b) => (a.finish! < b.finish! ? -1 : 1));
  const stalled = pace.filter((p) => p.total && p.weeks_left === null).length;
  const done = pace.filter((p) => p.weeks_left === 0).length;
  const parts: string[] = [];
  if (projected.length) parts.push(`At your current pace ${trackName(projected[0].track)} finishes first, on ${fmtDate(projected[0].finish!)}.`);
  if (done) parts.push(`${plural(done, "track")} complete.`);
  if (stalled) parts.push(`${plural(stalled, "track")} with no time logged in the last 4 weeks.`);
  return parts.join(" ") || "Log time on a track to see a projection.";
}

function timeTakeaway(grid: number[][]) {
  let best = { d: 0, h: 0, m: 0 };
  grid.forEach((row, d) => row.forEach((m, h) => (m > best.m ? (best = { d, h, m }) : null)));
  if (!best.m) return "No sessions yet.";
  const byDay = grid.map((row) => row.reduce((a, b) => a + b, 0));
  const topDay = byDay.indexOf(Math.max(...byDay));
  const morning = grid.flatMap((row) => row.slice(5, 12)).reduce((a, b) => a + b, 0);
  const evening = grid.flatMap((row) => row.slice(17, 24)).reduce((a, b) => a + b, 0);
  const lean = morning > evening ? "more mornings than evenings" : evening > morning ? "more evenings than mornings" : "evenly";
  return `You study most on ${WEEKDAYS[topDay]} and around ${pad(best.h)}:00; overall ${lean}.`;
}

function Action({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className={buttonClass("solid", "sm", "mt-3")}>
      {children}
      <ArrowRight className="size-3.5" />
    </Link>
  );
}

function SessionsBlock({
  sessions,
  render,
}: {
  sessions: ReturnType<typeof useSessions>;
  render: (rows: Session[]) => React.ReactNode;
}) {
  if (sessions.isPending) return <LoadingBlock rows={3} />;
  if (sessions.isError) return <ErrorState error={sessions.error} retry={() => sessions.refetch()} />;
  if (!sessions.data.length)
    return (
      <EmptyState title="No sessions yet">
        Start the timer on Today, or add a past session under History.
        <div>
          <Action href="/">Open Today</Action>
        </div>
      </EmptyState>
    );
  return <>{render(sessions.data)}</>;
}

function StatCard({
  label,
  icon,
  value,
  decimals = 0,
  suffix,
  hint,
  alert,
  className,
  children,
}: {
  label: string;
  icon: React.ReactNode;
  value: number | null;
  decimals?: number;
  suffix?: string;
  hint?: React.ReactNode;
  alert?: boolean;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <Panel tone={alert ? "cherry" : "neutral"} interactive pad={false} className={cn("flex flex-col gap-3 p-5", className)}>
      <div className="flex items-center justify-between gap-3">
        <span className={cn("label-caps", alert && "text-cherry-deep")}>{label}</span>
        <span className={cn("grid size-7 shrink-0 place-items-center rounded-md", alert ? "bg-card text-cherry" : "bg-paper text-foreground")}>{icon}</span>
      </div>
      <div className="flex items-baseline gap-1">
        {value === null ? (
          <span className="numeral text-4xl text-steel">—</span>
        ) : (
          <CountUp value={value} decimals={decimals} className={cn("numeral text-4xl", alert && "text-cherry-deep")} />
        )}
        {suffix && value !== null && <span className="text-sm font-medium text-muted-foreground">{suffix}</span>}
      </div>
      {children}
      {hint && <div className="text-xs text-muted-foreground">{hint}</div>}
    </Panel>
  );
}

function WeakCard({ w, passMark }: { w: Analytics["weakest"][number]; passMark: number }) {
  const low = w.score < passMark;
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <Tag>{trackName(w.track)}</Tag>
        <span className={cn("numeral text-3xl", low && "text-cherry")}>
          {Math.round(w.score)}
          <span className="text-sm font-medium tracking-normal">%</span>
        </span>
      </div>
      <div className="min-w-0">
        <div className="truncate text-sm font-semibold" title={w.title}>
          {w.title}
        </div>
        <div className="mt-0.5 truncate text-xs text-muted-foreground">
          {plural(w.attempts, "attempt")} · last {fmtShortDate(w.finished)}
        </div>
      </div>
      <Bar value={w.score} tone={low ? "cherry" : "ocean"} label={`${w.title} latest score`} />
      <div className="mt-auto flex items-center justify-between gap-3 text-xs">
        <span className={low ? "font-medium text-cherry-deep" : "text-muted-foreground"}>{low ? `Below ${passMark}%` : `At or above ${passMark}%`}</span>
        {w.available ? (
          <span className="inline-flex items-center gap-1 font-medium text-ocean-deep">
            Quiz
            <ArrowRight className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
          </span>
        ) : (
          <span className="text-muted-foreground">Bank removed</span>
        )}
      </div>
    </>
  );
  const shell = "surface flex h-full min-w-0 flex-col gap-3 p-4";
  return w.available ? (
    <Link href={quizHref(w.topic)} aria-label={`Quiz: ${w.title}`} className={cn(shell, "group lift")}>
      {body}
    </Link>
  ) : (
    <div className={cn(shell, "bg-paper/60")}>{body}</div>
  );
}

function PaceTable({ pace }: { pace: Analytics["pace"] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[27rem] text-sm">
        <thead>
          <tr>
            <th scope="col" className={thClass}>Track</th>
            <th scope="col" className={cn(thClass, numClass)}>Hours left</th>
            <th scope="col" className={cn(thClass, numClass)}>Per week</th>
            <th scope="col" className={cn(thClass, numClass)}>Weeks left</th>
            <th scope="col" className={cn(thClass, numClass)}>Finish</th>
          </tr>
        </thead>
        <tbody>
          {pace.map((p) => (
            <tr key={p.track} className="transition-colors hover:bg-paper/70 [&:last-child>td]:border-b-0">
              <td className={cn(tdClass, "font-medium")}>{trackName(p.track)}</td>
              <td className={cn(tdClass, numClass, "font-mono text-[0.8125rem]")}>{p.total ? p.remaining_hours.toFixed(1) : "—"}</td>
              <td className={cn(tdClass, numClass, "font-mono text-[0.8125rem]")}>{p.weekly_hours.toFixed(1)}</td>
              <td className={cn(tdClass, numClass, "font-mono text-[0.8125rem]")}>{p.weeks_left === null ? "—" : p.weeks_left}</td>
              <td className={cn(tdClass, "text-right")}>
                {!p.total ? (
                  <span className="text-xs text-muted-foreground">No topics yet</span>
                ) : p.weeks_left === 0 ? (
                  <Tag tone="ocean">Complete</Tag>
                ) : p.finish ? (
                  <span className="whitespace-nowrap font-mono text-[0.8125rem] tabular-nums">{fmtDate(p.finish)}</span>
                ) : (
                  <span className="text-xs text-muted-foreground">{p.weekly_hours > 0 ? "Over 10 years away" : "No pace yet"}</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function AnalyticsView() {
  const analytics = useAnalytics();
  const sessions = useSessions();
  const settings = useSettings();

  const days = useMemo(() => minutesByDay(sessions.data ?? []), [sessions.data]);
  const weekHour = useMemo(() => minutesByWeekHour(sessions.data ?? []), [sessions.data]);

  const header = (
    <PageHeader kicker="Analytics" title="Analytics" description="Where your time goes, how your scores move and what to work on next." />
  );

  if (analytics.isPending)
    return (
      <>
        {header}
        <LoadingBlock rows={8} />
      </>
    );
  if (analytics.isError)
    return (
      <>
        {header}
        <ErrorState error={analytics.error} retry={() => analytics.refetch()} />
      </>
    );

  const d = analytics.data;
  const passedN = d.attempts.by_status.passed ?? 0;
  const failedN = d.attempts.by_status.failed ?? 0;
  const graded = passedN + failedN;
  const passRate = graded ? (100 * passedN) / graded : null;
  const passMark = typicalPassMark(d.trend);
  const difficultyRows = d.by_difficulty.map((r) => ({ label: LEVEL_LABEL[Number(r.key)] ?? r.key, n: r.n, accuracy: r.accuracy }));
  const typeRows = d.by_type.map((r) => ({ label: TYPE_LABEL[r.key] ?? r.key, n: r.n, accuracy: r.accuracy }));
  const anyWeekly = d.weeks.some((w) => Object.values(w.hours).some((h) => h > 0));
  const alert = d.violations.last_30_days > 0;

  return (
    <>
      {header}
      <Stagger className="mb-5 grid grid-cols-2 gap-5 md:grid-cols-3 xl:grid-cols-5">
        <StatCard
          className="col-span-2 md:col-span-1"
          label="Hours"
          icon={<Clock className="size-4 text-ocean" />}
          value={d.totals.hours}
          decimals={1}
          suffix="h"
          hint={d.totals.sessions ? "Logged in total" : "Nothing logged yet"}
        />
        <StatCard label="Sessions" icon={<Timer className="size-4" />} value={d.totals.sessions} hint="Timer and manual" />
        <StatCard
          label="Attempts"
          icon={<GraduationCap className="size-4" />}
          value={d.attempts.total}
          hint={graded ? `${graded} graded` : "None graded"}
        />
        <StatCard
          label="Pass rate"
          icon={<Target className="size-4 text-ocean" />}
          value={passRate === null ? null : Math.round(passRate)}
          suffix="%"
          hint={graded ? `${passedN} of ${graded} graded` : "Of graded attempts"}
        >
          <Bar value={passRate ?? 0} tone="ocean" label="Pass rate" />
        </StatCard>
        <StatCard
          label="Violations"
          icon={<ShieldX className="size-4" />}
          value={d.violations.last_30_days}
          alert={alert}
          hint={`Last 30 days · ${d.violations.total} all time`}
        />
      </Stagger>

      <Stagger className="grid grid-cols-12 gap-5">
        <Panel className="col-span-12">
          <PanelHeader label="Year" title="Minutes studied per day, 53 weeks" icon={<CalendarDays className="size-4 text-ocean" />} />
          <SessionsBlock
            sessions={sessions}
            render={() => (
              <>
                <Takeaway>{heatTakeaway(days, settings.data)}</Takeaway>
                <CalendarHeatmap days={days} weeks={53} cell={13} target={settings.data?.target_weekday_min ?? 60} />
              </>
            )}
          />
        </Panel>

        <Panel className="col-span-12 xl:col-span-6">
          <PanelHeader label="Weekly hours" title="By track, last 12 weeks" icon={<ChartColumnStacked className="size-4" />} />
          {anyWeekly ? (
            <>
              <Takeaway>{weeklyTakeaway(d.weeks)}</Takeaway>
              <WeeklyHoursChart weeks={d.weeks} />
            </>
          ) : (
            <EmptyState title="Nothing logged in the last 12 weeks">
              Sessions stack up here by track once you log time.
              <div>
                <Action href="/">Open Today</Action>
              </div>
            </EmptyState>
          )}
        </Panel>

        <Panel className="col-span-12 xl:col-span-6">
          <PanelHeader label="Score trend" title={`Last ${d.trend.length || 40} graded attempts`} icon={<TrendingUp className="size-4 text-ocean" />} />
          {d.trend.length ? (
            <>
              <Takeaway>{trendTakeaway(d.trend)}</Takeaway>
              <ScoreTrendChart trend={d.trend} passMark={passMark} />
            </>
          ) : (
            <EmptyState title="No graded attempts yet">
              Take a quiz from a track page. Each graded attempt adds a point.
              <div>
                <Action href="/tracks/">Open quizzes</Action>
              </div>
            </EmptyState>
          )}
        </Panel>

        <Panel className="col-span-12 xl:col-span-5">
          <PanelHeader label="Skill radar" title="Topics passed of all topics" icon={<Radar className="size-4 text-ocean" />} />
          <Takeaway>{radarTakeaway(d.radar)}</Takeaway>
          <SkillRadar radar={d.radar} />
        </Panel>

        <div className="col-span-12 flex min-w-0 flex-col gap-5 md:col-span-6 xl:col-span-3">
          <Panel className="flex-1">
            <PanelHeader label="By difficulty" icon={<Layers className="size-4" />} />
            <Takeaway>{accuracyTakeaway(difficultyRows)}</Takeaway>
            <AccuracyBars rows={difficultyRows} />
          </Panel>

          <Panel className="flex-1">
            <PanelHeader label="By question type" icon={<Shapes className="size-4" />} />
            <Takeaway>{accuracyTakeaway(typeRows)}</Takeaway>
            <AccuracyBars rows={typeRows} />
          </Panel>
        </div>

        <div className="col-span-12 flex min-w-0 flex-col gap-5 md:col-span-6 xl:col-span-4">
          <Panel>
            <PanelHeader label="Attempt outcomes" title={plural(d.attempts.total, "attempt")} icon={<GraduationCap className="size-4" />} />
            {d.attempts.total ? (
              <>
                <Takeaway>
                  {`${Math.round((100 * passedN) / d.attempts.total)}% of all attempts passed; ${d.attempts.total - graded} ended without a grade.`}
                </Takeaway>
                <OutcomesBar byStatus={d.attempts.by_status} />
              </>
            ) : (
              <EmptyState title="No attempts yet">
                Every quiz attempt, including violations, is counted here.
                <div>
                  <Action href="/tracks/">Open quizzes</Action>
                </div>
              </EmptyState>
            )}
          </Panel>

          <Panel className="flex-1">
            <PanelHeader
              label="Recent violations"
              title={d.violations.last_30_days ? `${plural(d.violations.last_30_days, "violation")} in 30 days` : "None in the last 30 days"}
              icon={<ShieldX className={cn("size-4", alert && "text-cherry")} />}
            />
            {d.violations.recent.length ? (
              <ul className="flex flex-col gap-2">
                {d.violations.recent.map((v, i) => (
                  <li
                    key={`${v.finished}-${i}`}
                    className="flex items-start justify-between gap-4 rounded-lg border border-cherry-line bg-cherry-soft px-3 py-2.5 transition-colors hover:border-cherry"
                  >
                    <div className="min-w-0">
                      <div className="flex items-baseline gap-2 text-sm font-medium text-cherry-deep">
                        <span aria-hidden className="font-mono">×</span>
                        <span className="truncate">{v.title}</span>
                      </div>
                      <div className="mt-0.5 pl-5 text-xs text-foreground/70">{v.reason ?? "No reason recorded"}</div>
                    </div>
                    <span className="shrink-0 font-mono text-xs tabular-nums text-foreground/70">{fmtShortDate(v.finished)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState title="None recorded">
                Attempts ended by leaving fullscreen, switching windows or using the clipboard are listed here.
              </EmptyState>
            )}
          </Panel>
        </div>

        {d.weakest.length ? (
          <StaggerItem className="col-span-12 min-w-0">
            <Carousel
              label="Weakest topics"
              header={
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <h2 className="label-caps text-foreground">Weakest topics</h2>
                  <span className="text-sm text-muted-foreground">
                    {`Lowest latest score first: ${d.weakest[0].title} at ${Math.round(d.weakest[0].score)}%.`}
                    {d.weakest.some((w) => w.available) ? " Retake one when its cooldown ends." : ""}
                  </span>
                </div>
              }
              slideClassName="basis-[78%] sm:basis-[44%] lg:basis-[30%] xl:basis-[23.5%]"
            >
              {d.weakest.map((w) => (
                <WeakCard key={w.topic} w={w} passMark={passMark} />
              ))}
            </Carousel>
          </StaggerItem>
        ) : (
          <Panel className="col-span-12">
            <PanelHeader label="Weakest topics" title="Lowest latest graded score first" />
            <EmptyState title="Nothing to rank yet">
              Topics are ranked by their most recent graded score, lowest first.
              <div>
                <Action href="/tracks/">Open quizzes</Action>
              </div>
            </EmptyState>
          </Panel>
        )}

        <Panel className="col-span-12 xl:col-span-6">
          <PanelHeader label="Pace" title="Hours left ÷ weekly average, last 4 weeks" icon={<Route className="size-4" />} />
          <Takeaway>{paceTakeaway(d.pace)}</Takeaway>
          <PaceTable pace={d.pace} />
        </Panel>

        <Panel className="col-span-12 xl:col-span-6">
          <PanelHeader label="Time of day" title="Minutes by weekday and hour, all sessions" icon={<Sunrise className="size-4 text-ocean" />} />
          <SessionsBlock
            sessions={sessions}
            render={(rows) => (
              <>
                <Takeaway>
                  {timeTakeaway(weekHour)} {`Total ${fmtMinutes(rows.reduce((a, s) => a + s.seconds, 0) / 60)}.`}
                </Takeaway>
                <TimeOfDayGrid grid={weekHour} />
              </>
            )}
          />
        </Panel>
      </Stagger>
    </>
  );
}
