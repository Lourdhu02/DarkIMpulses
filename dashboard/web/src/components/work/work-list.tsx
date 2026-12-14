"use client";

import Link from "next/link";
import { EmptyState, ErrorState, LoadingBlock, Meter, PageHeader, SegmentMeter } from "@/components/swiss";
import { useWork } from "@/lib/queries";
import { WORK_STATUS_LABEL, itemHref, pad, workHref } from "@/lib/format";
import type { WorkTrackSummary } from "@/lib/types";
import { WORK_GLYPH, WORK_STATUSES, metaLine } from "./work-shared";

function TrackCard({ t, index }: { t: WorkTrackSummary; index: number }) {
  const done = t.counts.done + t.counts.review_due;
  const pct = t.total ? Math.round((100 * done) / t.total) : 0;
  const n = t.next;
  return (
    <article className="group relative flex flex-col gap-6 border-t border-foreground pt-4">
      <div className="flex items-baseline justify-between gap-3">
        <div className="flex items-baseline gap-3">
          <span className="font-mono text-xs text-muted-foreground">{pad(index + 1)}</span>
          <h2 className="text-lg font-semibold tracking-[-0.01em]">
            <Link
              href={workHref(t.track)}
              className="after:absolute after:inset-0 group-hover:underline group-hover:underline-offset-4"
              aria-label={`${t.title}, ${done} of ${t.total} done`}
            >
              {t.title}
            </Link>
          </h2>
        </div>
        <span className="text-sm tabular-nums text-muted-foreground">{t.total} items</span>
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex items-baseline gap-1">
          <span className="numeral text-[4.5rem]">{done}</span>
          <span className="text-xl font-semibold text-muted-foreground">/ {t.total}</span>
          <span className="label-caps ml-3">Done</span>
        </div>
        <Meter value={done} max={t.total} thick />
        <div className="text-right font-mono text-xs tabular-nums text-muted-foreground">{pct}%</div>
      </div>

      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-xs">
        {WORK_STATUSES.map((s) => (
          <div key={s} className="contents">
            <dt className="flex items-center gap-1.5 text-muted-foreground">
              <span aria-hidden className="font-mono">
                {WORK_GLYPH[s]}
              </span>
              {WORK_STATUS_LABEL[s]}
            </dt>
            <dd className="text-right font-mono tabular-nums">{t.counts[s] ?? 0}</dd>
          </div>
        ))}
      </dl>

      {t.phases.length > 0 && (
        <ul className="flex flex-col gap-3">
          {t.phases.map((p) => (
            <li key={p.key} className="flex flex-col gap-1.5">
              <div className="flex items-baseline justify-between gap-3 text-xs">
                <span className="truncate">
                  <span className="mr-2 font-mono text-muted-foreground">{p.key}</span>
                  {p.title}
                </span>
                <span className="font-mono tabular-nums text-muted-foreground">
                  {p.done}/{p.total}
                </span>
              </div>
              <SegmentMeter done={p.done} total={p.total} className="h-1.5" />
            </li>
          ))}
        </ul>
      )}

      <div className="mt-auto border-t border-border pt-3 text-sm">
        <div className="label-caps mb-1">Next</div>
        {!t.total ? (
          <span className="text-muted-foreground">No items</span>
        ) : !n ? (
          <span className="font-medium">Everything done</span>
        ) : (
          <div className="flex flex-col gap-0.5">
            <Link
              href={itemHref(n.id)}
              className="relative z-10 font-medium underline decoration-[var(--ash)] underline-offset-4 hover:decoration-foreground"
            >
              {n.title} →
            </Link>
            <span className="text-xs text-muted-foreground">
              {metaLine([n.phase_title, n.difficulty, n.minutes ? `${n.minutes} min` : null])}
            </span>
          </div>
        )}
      </div>
    </article>
  );
}

export function WorkList() {
  const work = useWork();
  const header = (description?: string) => (
    <PageHeader index={2} kicker="Work" title="Work" description={description ?? "Every problem, drill, build, case and topic in one list."} />
  );

  if (work.isLoading) {
    return (
      <>
        {header()}
        <LoadingBlock rows={6} />
      </>
    );
  }
  if (work.error || !work.data) {
    return (
      <>
        {header()}
        <ErrorState error={work.error} retry={() => work.refetch()} />
      </>
    );
  }

  const tracks = work.data;
  const total = tracks.reduce((s, t) => s + t.total, 0);
  const done = tracks.reduce((s, t) => s + t.counts.done + t.counts.review_due, 0);
  const due = tracks.reduce((s, t) => s + t.counts.review_due, 0);

  return (
    <>
      {header(
        total
          ? `${done} of ${total} items done across ${tracks.length} tracks${due ? `, ${due} due for review` : ""}. Done is your word; a review follows at 1, 3, 7, 14, 30 and 60 days.`
          : undefined,
      )}
      {tracks.length === 0 ? (
        <EmptyState title="No work lists yet">
          Add <span className="font-mono text-xs">work/&lt;track&gt;/items.json</span> to list a track here.
        </EmptyState>
      ) : (
        <div className="grid grid-cols-1 gap-x-6 gap-y-12 sm:grid-cols-2 xl:grid-cols-4">
          {tracks.map((t, i) => (
            <TrackCard key={t.track} t={t} index={i} />
          ))}
        </div>
      )}
    </>
  );
}
