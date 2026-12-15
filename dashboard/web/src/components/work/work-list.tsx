"use client";

import Link from "next/link";
import { ArrowUpRight, CircleCheck, RotateCw, Timer } from "lucide-react";
import { EmptyState, ErrorState, LoadingBlock, PageHeader } from "@/components/swiss";
import { Bar, Chip, CountUp, EASE, Panel, Ring, Stagger, StaggerItem, motion } from "@/components/kit";
import { useWork } from "@/lib/queries";
import { WORK_STATUS_LABEL, itemHref, workHref } from "@/lib/format";
import type { WorkStatus, WorkTrackSummary } from "@/lib/types";
import { cn } from "@/lib/utils";
import { StartOrOpen, WORK_GLYPH, metaLine } from "./work-shared";

function Glyph({ status }: { status: WorkStatus }) {
  return (
    <span aria-hidden className="font-mono text-[0.75rem] leading-none">
      {WORK_GLYPH[status]}
    </span>
  );
}

function Summary({ tracks }: { tracks: WorkTrackSummary[] }) {
  const total = tracks.reduce((s, t) => s + t.total, 0);
  const done = tracks.reduce((s, t) => s + t.counts.done + t.counts.review_due, 0);
  const due = tracks.reduce((s, t) => s + t.counts.review_due, 0);
  const active = tracks.reduce((s, t) => s + t.counts.in_progress, 0);
  const waiting = tracks.reduce((s, t) => s + t.counts.not_started, 0);
  const pct = total ? Math.round((100 * done) / total) : 0;
  return (
    <>
      <Panel className="col-span-12 md:col-span-6">
        <div className="flex items-center justify-between gap-3">
          <div className="label-caps flex items-center gap-2">
            <CircleCheck className="size-4 text-ocean" />
            Done across tracks
          </div>
          <Chip tone="ocean">{pct}%</Chip>
        </div>
        <div className="mt-4 flex items-baseline gap-2">
          <CountUp value={done} className="numeral text-5xl" />
          <span className="text-lg font-medium text-muted-foreground">/ {total}</span>
          <span className="ml-auto text-xs text-muted-foreground">
            {tracks.length} {tracks.length === 1 ? "track" : "tracks"}
          </span>
        </div>
        <Bar value={done} max={total} thick className="mt-4" label="Items done across tracks" />
      </Panel>
      <Panel tone={due > 0 ? "cherry" : "neutral"} className="col-span-6 md:col-span-3">
        <div className="label-caps flex items-center gap-2">
          <RotateCw className={cn("size-4", due > 0 ? "text-cherry" : "text-steel")} />
          Reviews due
        </div>
        <CountUp value={due} className={cn("numeral mt-4 block text-5xl", due > 0 && "text-cherry-deep")} />
        <div className={cn("mt-4 text-xs", due > 0 ? "text-cherry-deep" : "text-muted-foreground")}>{due > 0 ? "Due now" : "Nothing due"}</div>
      </Panel>
      <Panel className="col-span-6 md:col-span-3">
        <div className="label-caps flex items-center gap-2">
          <Timer className="size-4 text-foreground" />
          In progress
        </div>
        <CountUp value={active} className="numeral mt-4 block text-5xl" />
        <div className="mt-4 text-xs text-muted-foreground">{waiting} not started</div>
      </Panel>
    </>
  );
}

function PhaseSegments({ phases }: { phases: WorkTrackSummary["phases"] }) {
  const complete = phases.filter((p) => p.total > 0 && p.done >= p.total).length;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <span className="label-caps">Phases</span>
        <span className="font-mono text-xs tabular-nums text-muted-foreground">
          {complete}/{phases.length}
        </span>
      </div>
      <ul className="flex gap-1">
        {phases.map((p, i) => (
          <li key={p.key} className="relative h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-mist">
            <motion.span
              className="absolute inset-y-0 left-0 rounded-full bg-ocean"
              initial={{ width: 0 }}
              animate={{ width: `${p.total ? Math.min(100, (100 * p.done) / p.total) : 0}%` }}
              transition={{ duration: 0.7, ease: EASE, delay: 0.2 + i * 0.04 }}
            />
            <span className="sr-only">
              {p.title}, {p.done} of {p.total}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function TrackCard({ t }: { t: WorkTrackSummary }) {
  const done = t.counts.done + t.counts.review_due;
  const pct = t.total ? Math.round((100 * done) / t.total) : 0;
  const due = t.counts.review_due;
  const n = t.next;
  return (
    <StaggerItem className="col-span-12 md:col-span-6 xl:col-span-4">
      <article className="surface lift group relative flex h-full flex-col gap-4 p-5">
        <div className="flex items-center gap-4">
          <Ring value={done} max={t.total} size={64} stroke={7} label={`${t.title} progress`}>
            <span className="font-mono text-xs font-semibold tabular-nums">{pct}%</span>
          </Ring>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-base font-semibold tracking-[-0.01em]">
              <Link
                href={workHref(t.track)}
                aria-label={`${t.title}, ${done} of ${t.total} done`}
                className="after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-ocean"
              >
                {t.title}
              </Link>
            </h2>
            <div className="mt-1.5 flex items-baseline gap-1.5">
              <span className="numeral text-2xl">{done}</span>
              <span className="text-sm text-muted-foreground">/ {t.total} done</span>
            </div>
          </div>
          <ArrowUpRight aria-hidden className="size-4 shrink-0 self-start text-ash transition-colors group-hover:text-foreground" />
        </div>

        <div className="flex flex-wrap gap-1.5">
          <Chip tone="ocean" icon={<Glyph status="done" />}>
            {t.counts.done} {WORK_STATUS_LABEL.done.toLowerCase()}
          </Chip>
          <Chip tone={due > 0 ? "cherry" : "neutral"} icon={<Glyph status="review_due" />} className={cn(due === 0 && "text-muted-foreground")}>
            {due} {WORK_STATUS_LABEL.review_due.toLowerCase()}
          </Chip>
          <Chip icon={<Glyph status="in_progress" />}>
            {t.counts.in_progress} {WORK_STATUS_LABEL.in_progress.toLowerCase()}
          </Chip>
          <Chip icon={<Glyph status="not_started" />} className="text-muted-foreground">
            {t.counts.not_started} {WORK_STATUS_LABEL.not_started.toLowerCase()}
          </Chip>
          {t.counts.skipped > 0 && (
            <Chip icon={<Glyph status="skipped" />} className="text-muted-foreground">
              {t.counts.skipped} {WORK_STATUS_LABEL.skipped.toLowerCase()}
            </Chip>
          )}
        </div>

        {t.phases.length > 0 && <PhaseSegments phases={t.phases} />}

        <div className="mt-auto flex items-center gap-3 rounded-lg bg-paper px-3 py-2.5">
          <div className="min-w-0 flex-1">
            <div className="label-caps">Next</div>
            {!t.total ? (
              <div className="mt-0.5 text-sm text-muted-foreground">No items</div>
            ) : !n ? (
              <div className="mt-0.5 text-sm font-medium">Everything done</div>
            ) : (
              <>
                <Link
                  href={itemHref(n.id)}
                  className="relative z-10 mt-0.5 block truncate text-sm font-medium transition-colors hover:text-ocean-deep"
                >
                  {n.title}
                </Link>
                <div className="truncate text-xs text-muted-foreground">
                  {metaLine([n.phase_title, n.difficulty, n.minutes ? `${n.minutes} min` : null])}
                </div>
              </>
            )}
          </div>
          {n && <StartOrOpen id={n.id} title={n.title} status={n.status} small className="relative z-10" />}
        </div>
      </article>
    </StaggerItem>
  );
}

export function WorkList() {
  const work = useWork();
  const header = (
    <PageHeader
      kicker="Work"
      title="Work"
      description="Every problem, drill, build, case and topic in one list. Done is your word; a review follows at 1, 3, 7, 14, 30 and 60 days."
    />
  );

  if (work.isLoading) {
    return (
      <>
        {header}
        <LoadingBlock rows={6} />
      </>
    );
  }
  if (work.error || !work.data) {
    return (
      <>
        {header}
        <ErrorState error={work.error} retry={() => work.refetch()} />
      </>
    );
  }

  const tracks = work.data;

  return (
    <>
      {header}
      {tracks.length === 0 ? (
        <EmptyState title="No work lists yet">
          Add <span className="font-mono text-xs">work/&lt;track&gt;/items.json</span> to list a track here.
        </EmptyState>
      ) : (
        <Stagger className="grid grid-cols-12 gap-5">
          <Summary tracks={tracks} />
          {tracks.map((t) => (
            <TrackCard key={t.track} t={t} />
          ))}
        </Stagger>
      )}
    </>
  );
}
