"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { ErrorState, LoadingBlock, Meter, PageHeader, Section, SegmentMeter } from "@/components/swiss";
import { useOverview } from "@/lib/queries";
import { fmtDateTime, fmtHours, pad, quizHref, trackHref, trackIndex, trackName } from "@/lib/format";
import type { TrackSummary } from "@/lib/types";
import { isLocked } from "./topic-action";
import { cn } from "@/lib/utils";

type SortKey = "index" | "mastery" | "hours" | "remaining" | "remaining_hours";

const COLUMNS: { key: SortKey; label: string; value: (t: TrackSummary) => number }[] = [
  { key: "index", label: "Track", value: (t) => trackIndex(t.track) },
  { key: "mastery", label: "Mastery", value: (t) => t.mastery },
  { key: "hours", label: "Hours", value: (t) => t.hours },
  { key: "remaining", label: "Topics left", value: (t) => t.total - t.passed },
  { key: "remaining_hours", label: "Est. hours left", value: (t) => Math.max(0, t.est_hours - t.hours) },
];

function TrackPanel({ t }: { t: TrackSummary }) {
  const n = t.next;
  return (
    <article className="group relative flex flex-col gap-6 border-t border-foreground pt-4">
      <div className="flex items-baseline justify-between gap-3">
        <div className="flex items-baseline gap-3">
          <span className="font-mono text-xs text-muted-foreground">{pad(trackIndex(t.track))}</span>
          <h2 className="text-lg font-semibold tracking-[-0.01em]">
            <Link
              href={trackHref(t.track)}
              className="after:absolute after:inset-0 group-hover:underline group-hover:underline-offset-4"
              aria-label={`${trackName(t.track)}, ${Math.round(t.mastery)} percent mastery`}
            >
              {trackName(t.track)}
            </Link>
          </h2>
        </div>
        <span className="text-sm tabular-nums text-muted-foreground">
          {t.passed}/{t.total}
        </span>
      </div>

      <div className="flex items-baseline gap-1">
        <span className="numeral text-[4.5rem]">{Math.round(t.mastery)}</span>
        <span className="text-xl font-semibold text-muted-foreground">%</span>
        <span className="label-caps ml-3">Mastery</span>
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between text-xs">
          <span className="label-caps">Hours</span>
          <span className="tabular-nums">
            <span className="font-semibold">{fmtHours(t.hours)}</span>
            <span className="text-muted-foreground"> of {t.est_hours} h est.</span>
          </span>
        </div>
        <Meter value={t.hours} max={t.est_hours} />
      </div>

      {t.total ? (
        <ul className="flex flex-col gap-3">
          {t.phases.map((p) => (
            <li key={p.name} className="flex flex-col gap-1.5">
              <div className="flex items-baseline justify-between gap-3 text-xs">
                <span className="truncate">{p.name}</span>
                <span className="font-mono tabular-nums text-muted-foreground">
                  {p.passed}/{p.total}
                </span>
              </div>
              <SegmentMeter done={p.passed} total={p.total} className="h-1.5" />
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">
          No banks yet. Add one under <span className="font-mono text-xs">quiz/banks/{t.track}/</span>.
        </p>
      )}

      <div className="mt-auto border-t border-border pt-3 text-sm">
        <div className="label-caps mb-1">Next</div>
        {!t.total ? (
          <span className="text-muted-foreground">Nothing to take</span>
        ) : !n ? (
          <span className="font-medium">Every topic passed</span>
        ) : isLocked(n.locked_until) ? (
          <span className="text-muted-foreground">
            {n.title} <span className="text-xs">· locked until {fmtDateTime(n.locked_until as string)}</span>
          </span>
        ) : (
          <Link
            href={quizHref(n.topic)}
            className="relative z-10 font-medium underline decoration-[var(--ash)] underline-offset-4 hover:decoration-foreground"
          >
            {n.title} →
          </Link>
        )}
      </div>
    </article>
  );
}

function Comparison({ tracks }: { tracks: TrackSummary[] }) {
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: "mastery", desc: true });
  const rows = useMemo(() => {
    const col = COLUMNS.find((c) => c.key === sort.key) ?? COLUMNS[0];
    return [...tracks].sort((a, b) => (col.value(a) - col.value(b)) * (sort.desc ? -1 : 1));
  }, [tracks, sort]);

  const header = (key: SortKey, label: string, right = true) => {
    const active = sort.key === key;
    return (
      <th
        scope="col"
        aria-sort={active ? (sort.desc ? "descending" : "ascending") : "none"}
        className={cn("pb-2 font-normal", right ? "text-right" : "text-left")}
      >
        <button
          type="button"
          onClick={() => setSort({ key, desc: active ? !sort.desc : key !== "index" })}
          className={cn(
            "label-caps inline-flex items-center gap-1 hover:text-foreground",
            active && "text-foreground",
            right && "flex-row-reverse",
          )}
        >
          {label}
          {active &&
            (sort.desc ? (
              <ArrowDown size={12} strokeWidth={1.5} aria-hidden />
            ) : (
              <ArrowUp size={12} strokeWidth={1.5} aria-hidden />
            ))}
        </button>
      </th>
    );
  };

  return (
    <Section label="Comparison" title="Select a column heading to sort">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] border-collapse text-sm">
          <thead className="border-b border-foreground">
            <tr>
              {header("index", "Track", false)}
              {header("mastery", "Mastery")}
              <th scope="col" className="label-caps pb-2 text-right font-normal">
                Passed
              </th>
              {header("hours", "Hours")}
              <th scope="col" className="label-caps pb-2 text-right font-normal">
                Est. hours
              </th>
              {header("remaining", "Topics left")}
              {header("remaining_hours", "Est. hours left")}
            </tr>
          </thead>
          <tbody>
            {rows.map((t) => (
              <tr key={t.track} className="border-b border-border hover:bg-[var(--paper)]">
                <td className="py-2.5 pr-4">
                  <Link href={trackHref(t.track)} className="flex items-baseline gap-3 font-medium hover:underline hover:underline-offset-4">
                    <span className="font-mono text-xs text-muted-foreground">{pad(trackIndex(t.track))}</span>
                    {trackName(t.track)}
                  </Link>
                </td>
                <td className="py-2.5 pl-4">
                  <div className="flex items-center justify-end gap-3">
                    <Meter value={t.mastery} className="w-24" />
                    <span className="w-12 text-right tabular-nums">{Math.round(t.mastery)}%</span>
                  </div>
                </td>
                <td className="py-2.5 pl-4 text-right tabular-nums">
                  {t.passed}/{t.total}
                </td>
                <td className="py-2.5 pl-4 text-right tabular-nums">{fmtHours(t.hours)}</td>
                <td className="py-2.5 pl-4 text-right tabular-nums text-muted-foreground">{t.est_hours} h</td>
                <td className="py-2.5 pl-4 text-right tabular-nums">{t.total - t.passed}</td>
                <td className="py-2.5 pl-4 text-right tabular-nums">{fmtHours(Math.max(0, t.est_hours - t.hours))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  );
}

export function TracksView() {
  const overview = useOverview();
  const tracks = overview.data?.tracks;

  const header = (description?: string) => (
    <PageHeader
      index={2}
      kicker="Tracks"
      title="Tracks"
      description={description ?? "A topic counts as done only when its quiz is passed."}
    />
  );

  if (overview.isLoading) {
    return (
      <>
        {header()}
        <LoadingBlock rows={6} />
      </>
    );
  }
  if (overview.error || !tracks) {
    return (
      <>
        {header()}
        <ErrorState error={overview.error} retry={() => overview.refetch()} />
      </>
    );
  }

  const passed = tracks.reduce((s, t) => s + t.passed, 0);
  const total = tracks.reduce((s, t) => s + t.total, 0);
  const hours = tracks.reduce((s, t) => s + t.hours, 0);

  return (
    <>
      {header(
        `${passed} of ${total} topics passed across ${tracks.length} tracks, ${fmtHours(hours)} studied. A topic counts as done only when its quiz is passed.`,
      )}
      <div className="flex flex-col gap-16">
        <div className="grid grid-cols-1 gap-x-6 gap-y-12 sm:grid-cols-2 xl:grid-cols-4">
          {tracks.map((t) => (
            <TrackPanel key={t.track} t={t} />
          ))}
        </div>
        <Comparison tracks={tracks} />
      </div>
    </>
  );
}
