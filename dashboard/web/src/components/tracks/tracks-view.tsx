"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Check, Clock, GraduationCap, RotateCcw } from "lucide-react";
import { ErrorState, LoadingBlock, PageHeader } from "@/components/swiss";
import { Bar, Chip, CountUp, Panel, PanelHeader, Ring, Stagger, StaggerItem, buttonClass } from "@/components/kit";
import { useOverview } from "@/lib/queries";
import { TRACKS, fmtDateTime, fmtHours, quizHref, trackHref, trackIndex, trackName } from "@/lib/format";
import type { TopicView, TrackSummary } from "@/lib/types";
import { Pills } from "./pills";
import { TopicAction, isLocked } from "./topic-action";

type SortKey = "index" | "mastery" | "hours" | "remaining" | "remaining_hours";

const COLUMNS: { key: SortKey; label: string; value: (t: TrackSummary) => number }[] = [
  { key: "index", label: "Track", value: (t) => trackIndex(t.track) },
  { key: "mastery", label: "Mastery", value: (t) => t.mastery },
  { key: "hours", label: "Hours", value: (t) => t.hours },
  { key: "remaining", label: "Topics left", value: (t) => t.total - t.passed },
  { key: "remaining_hours", label: "Est. hours left", value: (t) => Math.max(0, t.est_hours - t.hours) },
];

const SHORT = Object.fromEntries(TRACKS.map((t) => [t.id, t.short]));

function TrackCard({ t }: { t: TrackSummary }) {
  const n = t.next;
  const name = trackName(t.track);
  const locked = !!n && isLocked(n.locked_until);
  const phasesDone = t.phases.filter((p) => p.total > 0 && p.passed >= p.total).length;
  const left = Math.max(0, t.est_hours - t.hours);
  return (
    <article className="surface lift group relative flex h-full min-w-0 flex-col gap-4 p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="grid h-6 min-w-7 shrink-0 place-items-center rounded-md bg-paper px-1 font-mono text-[0.625rem] font-semibold text-graphite">
              {SHORT[t.track] ?? "–"}
            </span>
            <h2 className="truncate text-base font-semibold tracking-[-0.01em]">
              <Link
                href={trackHref(t.track)}
                className="transition-colors after:absolute after:inset-0 after:rounded-xl group-hover:text-ocean-deep"
                aria-label={`${name}, ${Math.round(t.mastery)} percent mastery`}
              >
                {name}
              </Link>
            </h2>
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="numeral text-3xl">{t.passed}</span>
            <span className="text-sm font-medium text-muted-foreground">of {t.total} passed</span>
          </div>
        </div>
        <Ring value={t.mastery} size={64} stroke={7} tone="ocean" label={`${name} mastery`}>
          <span className="font-mono text-xs font-semibold tabular-nums">{Math.round(t.mastery)}%</span>
        </Ring>
      </div>

      <div className="flex flex-col gap-1.5">
        <div className="flex items-baseline justify-between gap-3 text-xs">
          <span className="inline-flex items-center gap-1.5 text-muted-foreground">
            <Clock className="size-3.5" aria-hidden />
            Hours
          </span>
          <span className="tabular-nums">
            <span className="font-semibold">{fmtHours(t.hours)}</span>
            <span className="text-muted-foreground"> of {t.est_hours} h · {fmtHours(left)} left</span>
          </span>
        </div>
        <Bar value={t.hours} max={t.est_hours} tone="ink" label={`${name} hours`} />
      </div>

      {t.total ? (
        <div className="flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between gap-3 text-xs">
            <span className="text-muted-foreground">Phases</span>
            <span className="tabular-nums text-muted-foreground">
              <span className="font-semibold text-foreground">{phasesDone}</span> of {t.phases.length} complete
            </span>
          </div>
          <ul className="flex gap-1" aria-label={`${name} phase progress`}>
            {t.phases.map((p, i) => (
              <li key={p.name + i} className="min-w-0 flex-1" title={`${p.name}: ${p.passed} of ${p.total}`}>
                <Bar value={p.passed} max={p.total} tone="ocean" label={`${p.name}: ${p.passed} of ${p.total} passed`} />
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="text-xs leading-relaxed text-muted-foreground">
          No banks yet. Add one under <span className="font-mono">quiz/banks/{t.track}/</span>.
        </p>
      )}

      <div className="mt-auto flex items-end justify-between gap-3 border-t border-border pt-3">
        <div className="min-w-0">
          <div className="label-caps">Next</div>
          {!t.total ? (
            <div className="mt-0.5 text-sm text-muted-foreground">Nothing to take</div>
          ) : !n ? (
            <Chip tone="ocean" icon={<Check className="size-3.5" aria-hidden />} className="mt-1">
              Every topic passed
            </Chip>
          ) : (
            <>
              <div className="mt-0.5 truncate text-sm font-medium" title={n.title}>
                {n.title}
              </div>
              {locked && (
                <div className="truncate text-xs text-muted-foreground">Unlocks {fmtDateTime(n.locked_until as string)}</div>
              )}
            </>
          )}
        </div>
        {n && t.total > 0 && <TopicAction topic={n} size="sm" compact className="relative z-10 shrink-0" />}
      </div>
    </article>
  );
}

function Summary({ tracks, recheck }: { tracks: TrackSummary[]; recheck: TopicView[] }) {
  const passed = tracks.reduce((s, t) => s + t.passed, 0);
  const total = tracks.reduce((s, t) => s + t.total, 0);
  const hours = tracks.reduce((s, t) => s + t.hours, 0);
  const est = tracks.reduce((s, t) => s + t.est_hours, 0);
  const mastery = total ? tracks.reduce((s, t) => s + t.mastery * t.total, 0) / total : 0;
  const due = recheck.length;
  const first = recheck.find((x) => !isLocked(x.locked_until));
  const span = "col-span-12 sm:col-span-6 xl:col-span-3";
  return (
    <>
      <Panel className={span}>
        <PanelHeader label="Topics passed" icon={<GraduationCap className="size-4 text-ocean" />} className="mb-4" />
        <div className="flex items-baseline gap-1.5">
          <CountUp value={passed} className="numeral text-5xl" />
          <span className="text-sm font-medium text-muted-foreground">of {total}</span>
        </div>
        <Bar value={passed} max={total} tone="ocean" thick className="mt-4" label="Topics passed" />
        <div className="mt-2 text-xs text-muted-foreground">
          {total - passed} left across {tracks.length} tracks
        </div>
      </Panel>

      <Panel className={span}>
        <div className="flex h-full items-center gap-5">
          <Ring value={mastery} size={104} stroke={10} tone="ocean" label="Overall mastery">
            <CountUp value={Math.round(mastery)} suffix="%" className="numeral text-2xl" />
          </Ring>
          <div className="min-w-0">
            <div className="label-caps text-foreground">Overall mastery</div>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              A topic counts as done only when its quiz is passed.
            </p>
          </div>
        </div>
      </Panel>

      <Panel className={span}>
        <PanelHeader label="Hours studied" icon={<Clock className="size-4" />} className="mb-4" />
        <div className="flex items-baseline gap-1.5">
          <CountUp value={hours} decimals={hours < 10 ? 1 : 0} className="numeral text-5xl" />
          <span className="text-sm font-medium text-muted-foreground">of {est} h est.</span>
        </div>
        <Bar value={hours} max={est} tone="ink" thick className="mt-4" label="Hours studied" />
        <div className="mt-2 text-xs text-muted-foreground">{fmtHours(Math.max(0, est - hours))} left by estimate</div>
      </Panel>

      <Panel className={span} tone={due > 0 ? "cherry" : "neutral"}>
        <PanelHeader
          label="Re-checks due"
          icon={<RotateCcw className={due > 0 ? "size-4 text-cherry" : "size-4"} />}
          className="mb-4"
        />
        <div className="flex items-end justify-between gap-3">
          <div className="flex items-baseline gap-1.5">
            <CountUp value={due} className={due > 0 ? "numeral text-5xl text-cherry-deep" : "numeral text-5xl"} />
            <span className="text-sm font-medium text-muted-foreground">{due === 1 ? "topic" : "topics"}</span>
          </div>
          {first && (
            <Link href={quizHref(first.topic)} aria-label={`Re-check ${first.title}`} className={buttonClass("cherry", "sm")}>
              Re-check
            </Link>
          )}
        </div>
        <div className="mt-4 truncate text-xs text-foreground/75">
          {due > 0
            ? recheck
                .slice(0, 2)
                .map((x) => x.title)
                .join(" · ") + (due > 2 ? ` · +${due - 2}` : "")
            : "Nothing due. Passed topics come back here on their re-check date."}
        </div>
      </Panel>
    </>
  );
}

export function TracksView() {
  const overview = useOverview();
  const tracks = overview.data?.tracks;
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: "index", desc: false });

  const rows = useMemo(() => {
    if (!tracks) return [];
    const col = COLUMNS.find((c) => c.key === sort.key) ?? COLUMNS[0];
    return [...tracks].sort((a, b) => (col.value(a) - col.value(b)) * (sort.desc ? -1 : 1));
  }, [tracks, sort]);

  const header = (
    <PageHeader kicker="Tracks" title="Tracks" description="A topic counts as done only when its quiz is passed." />
  );

  if (overview.isLoading) {
    return (
      <>
        {header}
        <LoadingBlock rows={6} />
      </>
    );
  }
  if (overview.error || !tracks) {
    return (
      <>
        {header}
        <ErrorState error={overview.error} retry={() => overview.refetch()} />
      </>
    );
  }

  const Arrow = sort.desc ? ArrowDown : ArrowUp;

  return (
    <>
      {header}
      <Stagger className="grid grid-cols-12 gap-5">
        <Summary tracks={tracks} recheck={overview.data?.recheck ?? []} />
        <StaggerItem className="col-span-12 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-baseline gap-3">
            <h2 className="label-caps text-foreground">All tracks</h2>
            <span className="text-sm text-muted-foreground">{tracks.length} tracks</span>
          </div>
          <Pills
            name="track-sort"
            label="Sort tracks"
            kind="toggle"
            value={sort.key}
            onChange={(key) => setSort({ key, desc: sort.key === key ? !sort.desc : key !== "index" })}
            options={COLUMNS.map((c) => ({
              id: c.key,
              label: c.label,
              icon: sort.key === c.key ? <Arrow className="size-3.5" aria-hidden /> : undefined,
              hint:
                sort.key === c.key
                  ? `Sort by ${c.label}, ${sort.desc ? "descending" : "ascending"}`
                  : `Sort by ${c.label}`,
            }))}
          />
        </StaggerItem>
        {rows.map((t) => (
          <StaggerItem key={t.track} layout className="col-span-12 sm:col-span-6 xl:col-span-3">
            <TrackCard t={t} />
          </StaggerItem>
        ))}
      </Stagger>
    </>
  );
}
