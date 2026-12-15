"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart } from "recharts";
import { Check, Layers, Lock, Radar as RadarIcon } from "lucide-react";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { EmptyState, ErrorState, LoadingBlock, PageHeader, StatusMark } from "@/components/swiss";
import {
  AnimatePresence,
  Bar,
  Chip,
  CountUp,
  Panel,
  PanelHeader,
  Ring,
  Stagger,
  StaggerItem,
  buttonClass,
  motion,
} from "@/components/kit";
import { Carousel } from "@/components/kit/carousel";
import { useTrack } from "@/lib/queries";
import { TRACKS, fmtDate, fmtDateTime, fmtDuration, fmtHours, pad, trackName } from "@/lib/format";
import type { Phase, TopicView, TrackSummary } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Pills } from "./pills";
import { TopicAction, fmtScore, isLocked } from "./topic-action";

const back = { href: "/tracks/", label: "Tracks" };
const radarConfig = {
  mastery: { label: "Passed", color: "var(--ocean)" },
} satisfies ChartConfig;

const phasePct = (p: Phase) => (p.total ? Math.round((100 * p.passed) / p.total) : 0);

type FilterId = "all" | "todo" | "passed" | "recheck" | "locked";

const FILTERS: { id: FilterId; label: string; test: (x: TopicView) => boolean }[] = [
  { id: "all", label: "All", test: () => true },
  { id: "todo", label: "To do", test: (x) => x.status !== "passed" && x.status !== "recheck_due" },
  { id: "passed", label: "Passed", test: (x) => x.status === "passed" },
  { id: "recheck", label: "Re-check due", test: (x) => x.status === "recheck_due" },
  { id: "locked", label: "Locked", test: (x) => isLocked(x.locked_until) },
];

const ROW = "xl:grid-cols-[2rem_minmax(0,1fr)_11rem_3.5rem_3.5rem_3.5rem_4rem_6.5rem]";

function SkillRadar({ phases }: { phases: Phase[] }) {
  if (phases.length < 3) {
    return (
      <ul className="flex flex-col gap-4">
        {phases.map((p) => (
          <li key={p.name} className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between text-sm">
              <span>{p.name}</span>
              <span className="font-mono tabular-nums">{phasePct(p)}%</span>
            </div>
            <Bar value={p.passed} max={p.total} thick tone="ocean" label={`${p.name} passed`} />
          </li>
        ))}
      </ul>
    );
  }
  const data = phases.map((p) => ({
    phase: p.name.split(" · ")[0],
    full: p.name,
    mastery: phasePct(p),
    passed: p.passed,
    total: p.total,
  }));
  return (
    <ChartContainer config={radarConfig} className="mx-auto aspect-square max-h-[250px] w-full">
      <RadarChart data={data} outerRadius="72%">
        <PolarGrid stroke="var(--mist)" />
        <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} tickCount={5} />
        <PolarAngleAxis dataKey="phase" tick={{ fontSize: 11, fill: "#6b6b6b" }} />
        <ChartTooltip
          content={
            <ChartTooltipContent
              className="rounded-lg border-border shadow-lift"
              hideIndicator
              formatter={(value, _name, item) => (
                <span className="flex w-full justify-between gap-4">
                  <span className="text-muted-foreground">
                    {item.payload.full}: {item.payload.passed} of {item.payload.total} passed
                  </span>
                  <span className="font-mono tabular-nums">{Number(value)}%</span>
                </span>
              )}
            />
          }
        />
        <Radar
          dataKey="mastery"
          stroke="var(--ocean)"
          strokeWidth={2}
          fill="var(--ocean)"
          fillOpacity={0.14}
          dot={false}
          isAnimationActive={false}
        />
      </RadarChart>
    </ChartContainer>
  );
}

function stateNote(x: TopicView) {
  if (isLocked(x.locked_until)) return `Locked until ${fmtDateTime(x.locked_until as string)}`;
  if (x.recheck_on && (x.status === "passed" || x.status === "recheck_due")) return `Re-check ${fmtDate(x.recheck_on)}`;
  return null;
}

function Cell({ label, strong, children }: { label: string; strong?: boolean; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline gap-1.5 xl:block xl:text-right">
      <span className="label-caps xl:sr-only">{label}</span>
      <span className={cn("font-mono text-sm tabular-nums", strong && "font-semibold")}>{children}</span>
    </div>
  );
}

function TopicRow({ x }: { x: TopicView }) {
  const note = stateNote(x);
  const locked = isLocked(x.locked_until);
  return (
    <motion.li
      layout="position"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      className={cn(
        "grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-2 py-3 transition-colors hover:bg-paper",
        ROW,
      )}
    >
      <span className="font-mono text-xs text-muted-foreground">{pad(x.order)}</span>
      <div className="min-w-0">
        <div className="truncate text-sm font-medium" title={x.title}>
          {x.title}
        </div>
        <div className="mt-0.5 truncate text-xs text-muted-foreground">
          {[
            x.plan_ref,
            `${x.draw} of ${x.questions} questions`,
            `${x.time_limit_min} min`,
            `pass ${x.pass_mark}%`,
            `est ${x.est_hours} h`,
          ]
            .filter(Boolean)
            .join(" · ")}
        </div>
      </div>
      <div className="col-span-3 flex flex-wrap items-center gap-x-5 gap-y-1 xl:contents">
        <div className="min-w-0">
          <StatusMark status={x.status} />
          {note && (
            <div
              className={cn(
                "mt-0.5 flex items-center gap-1 truncate text-xs",
                x.status === "recheck_due" && !locked ? "text-cherry-deep" : "text-muted-foreground",
              )}
            >
              {locked && <Lock className="size-3 shrink-0" aria-hidden />}
              <span className="truncate">{note}</span>
            </div>
          )}
        </div>
        <Cell label="Best" strong>
          {fmtScore(x.best)}
        </Cell>
        <Cell label="Last">{fmtScore(x.last_score)}</Cell>
        <Cell label="Attempts">{x.attempts}</Cell>
        <Cell label="Studied">{x.seconds ? fmtDuration(x.seconds) : "—"}</Cell>
      </div>
      <TopicAction topic={x} size="sm" compact className="col-start-3 row-start-1 justify-self-end xl:col-start-8" />
    </motion.li>
  );
}

function PhasePanel({ phase, index, topics }: { phase: Phase; index: number; topics: TopicView[] }) {
  const pct = phasePct(phase);
  return (
    <Panel className="col-span-12">
      <PanelHeader
        label={`${pad(index + 1)} ${phase.name}`}
        title={`${phase.passed} of ${phase.total} passed`}
        actions={<Chip tone={pct >= 100 ? "ocean" : "neutral"}>{pct}%</Chip>}
        className="mb-3"
      />
      <div aria-hidden className={cn("hidden gap-x-4 border-b border-border px-2 pb-2 xl:grid", ROW)}>
        <span className="label-caps">#</span>
        <span className="label-caps">Topic</span>
        <span className="label-caps">Status</span>
        <span className="label-caps text-right">Best</span>
        <span className="label-caps text-right">Last</span>
        <span className="label-caps text-right">Tries</span>
        <span className="label-caps text-right">Studied</span>
        <span />
      </div>
      <ul className="divide-y divide-border">
        <AnimatePresence initial={false}>
          {topics.map((x) => (
            <TopicRow key={x.topic} x={x} />
          ))}
        </AnimatePresence>
      </ul>
    </Panel>
  );
}

function PhaseCard({
  phase,
  index,
  active,
  onSelect,
}: {
  phase: Phase;
  index: number;
  active: boolean;
  onSelect: () => void;
}) {
  const pct = phasePct(phase);
  return (
    <button
      type="button"
      aria-pressed={active}
      aria-label={`${phase.name}, ${phase.passed} of ${phase.total} passed`}
      onClick={onSelect}
      className={cn(
        "lift flex h-full w-full flex-col gap-3 rounded-xl border bg-card p-4 text-left",
        active ? "border-ocean glow-ocean" : "border-border shadow-card",
      )}
    >
      <span className="flex w-full items-center justify-between gap-3">
        <span className="font-mono text-xs text-muted-foreground">{pad(index + 1)}</span>
        {pct >= 100 ? (
          <Chip tone="ocean" icon={<Check className="size-3.5" aria-hidden />}>
            Complete
          </Chip>
        ) : (
          <span className="font-mono text-xs font-semibold tabular-nums">{pct}%</span>
        )}
      </span>
      <span className="block w-full truncate text-sm font-semibold">{phase.name}</span>
      <Bar value={phase.passed} max={phase.total} tone="ocean" label={`${phase.name} passed`} />
      <span className="text-xs text-muted-foreground">
        {phase.passed} of {phase.total} passed
      </span>
    </button>
  );
}

function Mini({ label, value, unit, children }: { label: string; value: React.ReactNode; unit?: string; children?: React.ReactNode }) {
  return (
    <div className="min-w-0 rounded-lg bg-paper p-3">
      <div className="label-caps">{label}</div>
      <div className="mt-1.5 flex items-baseline gap-1.5">
        <span className="numeral text-2xl">{value}</span>
        {unit && <span className="truncate text-xs font-medium text-muted-foreground">{unit}</span>}
      </div>
      {children}
    </div>
  );
}

function Detail({ t }: { t: TrackSummary }) {
  const name = trackName(t.track);
  const remaining = t.total - t.passed;
  const [filter, setFilter] = useState<FilterId>("all");
  const [phase, setPhase] = useState<number | null>(null);

  const scoped = useMemo(
    () => t.phases.map((p, index) => ({ phase: p, index })).filter((p) => phase === null || p.index === phase),
    [t.phases, phase],
  );
  const counts = useMemo(() => {
    const all = scoped.flatMap((p) => p.phase.topics ?? []);
    return Object.fromEntries(FILTERS.map((f) => [f.id, all.filter(f.test).length])) as Record<FilterId, number>;
  }, [scoped]);
  const test = (FILTERS.find((f) => f.id === filter) ?? FILTERS[0]).test;
  const shown = scoped
    .map((p) => ({ ...p, topics: (p.phase.topics ?? []).filter(test) }))
    .filter((p) => p.topics.length > 0);

  const header = (
    <PageHeader
      back={back}
      title={name}
      description={
        t.total
          ? `${t.passed} of ${t.total} topics passed, ${remaining} to go. ${fmtHours(t.hours)} studied of ${t.est_hours} h estimated.`
          : "No quiz banks in this track yet."
      }
    />
  );

  if (t.total === 0) {
    return (
      <>
        {header}
        <EmptyState title="No topics in this track yet">
          Add a bank at <span className="font-mono text-xs">quiz/banks/{t.track}/&lt;NN&gt;-&lt;slug&gt;.json</span>. The format
          is described in quiz/SCHEMA.md; check it with{" "}
          <span className="font-mono text-xs">python quiz/validate.py quiz/banks/{t.track}</span>.
          <div className="mt-4">
            <Link href="/tracks/" className={buttonClass("outline", "sm")}>
              Back to tracks
            </Link>
          </div>
        </EmptyState>
      </>
    );
  }

  return (
    <>
      {header}
      <Stagger className="grid grid-cols-12 gap-5">
        <Panel className="col-span-12 xl:col-span-7">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
            <Ring value={t.mastery} size={148} stroke={13} tone="ocean" label={`${name} mastery`} className="mx-auto sm:mx-0">
              <div>
                <CountUp value={Math.round(t.mastery)} suffix="%" className="numeral text-4xl" />
                <div className="label-caps mt-1.5 text-[0.5625rem] leading-none">Mastery</div>
              </div>
            </Ring>
            <div className="grid min-w-0 flex-1 grid-cols-2 gap-3">
              <Mini label="Passed" value={<CountUp value={t.passed} />} unit={`of ${t.total}`}>
                <Bar value={t.passed} max={t.total} tone="ocean" className="mt-2.5" label="Topics passed" />
              </Mini>
              <Mini label="Hours" value={<CountUp value={t.hours} decimals={1} />} unit={`of ${t.est_hours} h`}>
                <Bar value={t.hours} max={t.est_hours} tone="ink" className="mt-2.5" label="Hours studied" />
              </Mini>
              <Mini label="Questions in banks" value={t.questions ?? "—"} />
              <Mini label="Phases" value={t.phases.length} unit={`${remaining} topics to go`} />
            </div>
          </div>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <div className="min-w-0">
              <div className="label-caps">Next topic</div>
              <div className="mt-0.5 truncate text-sm font-medium">{t.next ? t.next.title : "Every topic passed"}</div>
            </div>
            {t.next ? (
              <TopicAction topic={t.next} />
            ) : (
              <Chip tone="ocean" icon={<Check className="size-3.5" aria-hidden />}>
                Track complete
              </Chip>
            )}
          </div>
        </Panel>

        <Panel className="col-span-12 xl:col-span-5">
          <PanelHeader
            label="Skill radar"
            title="Share of topics passed per phase"
            icon={<RadarIcon className="size-4 text-ocean" />}
            className="mb-3"
          />
          <SkillRadar phases={t.phases} />
        </Panel>

        {t.phases.length > 1 && (
          <StaggerItem className="col-span-12">
            <Carousel
              label="Phases"
              header={
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <h2 className="label-caps flex items-center gap-2 text-foreground">
                    <Layers className="size-4" aria-hidden />
                    Phases
                  </h2>
                  <span className="text-sm text-muted-foreground">Select one to show only its topics</span>
                  {phase !== null && (
                    <button type="button" onClick={() => setPhase(null)} className={buttonClass("ghost", "sm", "h-7 px-2")}>
                      Show all
                    </button>
                  )}
                </div>
              }
              slideClassName="basis-[78%] sm:basis-[44%] lg:basis-[31%] xl:basis-[23.5%]"
            >
              {t.phases.map((p, i) => (
                <PhaseCard
                  key={p.name + i}
                  phase={p}
                  index={i}
                  active={phase === i}
                  onSelect={() => setPhase(phase === i ? null : i)}
                />
              ))}
            </Carousel>
          </StaggerItem>
        )}

        <StaggerItem className="col-span-12 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-baseline gap-3">
            <h2 className="label-caps text-foreground">Topics</h2>
            <span className="text-sm text-muted-foreground">
              {counts[filter]} shown{phase !== null ? ` in ${t.phases[phase]?.name ?? "phase"}` : ""}
            </span>
          </div>
          <Pills
            name="topic-filter"
            label="Filter topics"
            value={filter}
            onChange={setFilter}
            options={FILTERS.map((f) => ({ id: f.id, label: f.label, count: counts[f.id] }))}
          />
        </StaggerItem>

        {shown.length === 0 ? (
          <StaggerItem className="col-span-12">
            <EmptyState title="No topics match this filter">
              <button
                type="button"
                onClick={() => {
                  setFilter("all");
                  setPhase(null);
                }}
                className={buttonClass("outline", "sm", "mt-2")}
              >
                Show all topics
              </button>
            </EmptyState>
          </StaggerItem>
        ) : (
          shown.map((p) => <PhasePanel key={p.phase.name + p.index} phase={p.phase} index={p.index} topics={p.topics} />)
        )}
      </Stagger>
    </>
  );
}

export function TrackDetail() {
  const params = useSearchParams();
  const name = params.get("name") ?? "";
  const known = TRACKS.some((t) => t.id === name);
  const track = useTrack(known ? name : "");

  if (!known) {
    return (
      <>
        <PageHeader back={back} title="Unknown track" />
        <ErrorState
          error={new Error(name ? `There is no track called "${name}".` : "No track was given in the address.")}
        />
        <div className="mt-4">
          <Link href="/tracks/" className={buttonClass("outline", "sm")}>
            Back to tracks
          </Link>
        </div>
      </>
    );
  }
  if (track.isLoading) {
    return (
      <>
        <PageHeader back={back} title={trackName(name)} />
        <LoadingBlock rows={6} />
      </>
    );
  }
  if (track.error || !track.data) {
    return (
      <>
        <PageHeader back={back} title={trackName(name)} />
        <ErrorState error={track.error} retry={() => track.refetch()} />
      </>
    );
  }
  return <Detail key={track.data.track} t={track.data} />;
}
