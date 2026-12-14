"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { EmptyState, ErrorState, LoadingBlock, PageHeader, Section, Tag } from "@/components/swiss";
import { Input } from "@/components/ui/input";
import { useWorkTrack } from "@/lib/queries";
import { TRACKS, WORK_STATUS_LABEL, WORK_TYPE_LABEL, fmtDate, itemHref, pad, quizHref, trackName } from "@/lib/format";
import type { WorkItem, WorkStatus, WorkTrack } from "@/lib/types";
import { cn } from "@/lib/utils";
import { StartOrOpen, WORK_GLYPH, WORK_STATUSES, WorkStatusMark } from "./work-shared";

const back = { href: "/work/", label: "Work" };
type Filter = "all" | WorkStatus;

function PhaseTable({
  phase,
  index,
  items,
  total,
  done,
}: {
  phase: WorkTrack["phases"][number];
  index: number;
  items: WorkItem[];
  total: number;
  done: number;
}) {
  const quiz = items.find((x) => x.quiz)?.quiz ?? "";
  return (
    <Section
      label={`${pad(index + 1)} ${phase.title}`}
      title={`${done} of ${total} done`}
      actions={
        quiz ? (
          <Link href={quizHref(quiz)} className="text-sm font-medium underline-offset-4 hover:underline">
            Phase quiz →
          </Link>
        ) : undefined
      }
    >
      {phase.note && <p className="-mt-2 mb-5 max-w-[62ch] text-sm text-muted-foreground">{phase.note}</p>}
      {items.length === 0 ? (
        <p className="py-3 text-sm text-muted-foreground">No items match the filter.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-sm">
            <thead className="border-b border-foreground">
              <tr className="text-left">
                <th scope="col" className="label-caps w-10 pb-2 font-normal">
                  #
                </th>
                <th scope="col" className="label-caps pb-2 font-normal">
                  Status
                </th>
                <th scope="col" className="label-caps pb-2 pl-4 font-normal">
                  Type
                </th>
                <th scope="col" className="label-caps pb-2 pl-4 font-normal">
                  Title
                </th>
                <th scope="col" className="label-caps pb-2 pl-4 font-normal">
                  Difficulty
                </th>
                <th scope="col" className="label-caps pb-2 pl-4 text-right font-normal">
                  Min
                </th>
                <th scope="col" className="label-caps pb-2 pl-4 font-normal">
                  Next review
                </th>
                <th scope="col" className="label-caps pb-2 pl-4 text-center font-normal">
                  LC
                </th>
                <th scope="col" className="pb-2 pl-4">
                  <span className="sr-only">Action</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map((x) => (
                <tr key={x.id} className="border-b border-border align-middle hover:bg-[var(--paper)]">
                  <td className="py-3 font-mono text-xs text-muted-foreground">{pad(x.order)}</td>
                  <td className="py-3">
                    <WorkStatusMark status={x.status} />
                  </td>
                  <td className="py-3 pl-4">
                    <Tag>{WORK_TYPE_LABEL[x.type] ?? x.type}</Tag>
                  </td>
                  <td className="py-3 pl-4">
                    <Link href={itemHref(x.id)} className="font-medium hover:underline hover:underline-offset-4">
                      {x.title}
                    </Link>
                  </td>
                  <td className="py-3 pl-4 text-xs capitalize text-muted-foreground">{x.difficulty || "—"}</td>
                  <td className="py-3 pl-4 text-right tabular-nums">{x.minutes || "—"}</td>
                  <td className="py-3 pl-4 text-xs whitespace-nowrap text-muted-foreground">
                    {x.next_review && (x.status === "done" || x.status === "review_due") ? fmtDate(x.next_review) : "—"}
                  </td>
                  <td className="py-3 pl-4 text-center font-mono text-xs" aria-label={x.leetcode ? "Submitted on LeetCode" : undefined}>
                    {x.leetcode ? "✓" : ""}
                  </td>
                  <td className="py-3 pl-4 text-right">
                    <StartOrOpen id={x.id} title={x.title} status={x.status} small />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Section>
  );
}

function Detail({ t }: { t: WorkTrack }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [q, setQ] = useState("");

  const counts = useMemo(() => {
    const out: Record<Filter, number> = { all: t.items.length, not_started: 0, in_progress: 0, done: 0, review_due: 0, skipped: 0 };
    for (const x of t.items) out[x.status] += 1;
    return out;
  }, [t.items]);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return t.items.filter((x) => (filter === "all" || x.status === filter) && (!needle || x.title.toLowerCase().includes(needle)));
  }, [t.items, filter, q]);

  const done = counts.done + counts.review_due;
  const phases = t.phases.map((p) => {
    const all = t.items.filter((x) => x.phase === p.key);
    return {
      phase: p,
      items: shown.filter((x) => x.phase === p.key),
      total: all.length,
      done: all.filter((x) => x.status === "done" || x.status === "review_due").length,
    };
  });
  const orphans = shown.filter((x) => !t.phases.some((p) => p.key === x.phase));

  return (
    <>
      <PageHeader
        index={2}
        back={back}
        title={t.title}
        description={
          t.items.length
            ? `${done} of ${t.items.length} done, ${counts.in_progress} in progress, ${counts.review_due} due for review, ${counts.skipped} skipped.`
            : "No items in this track yet."
        }
      />
      {t.items.length === 0 ? (
        <EmptyState title="No items">
          Add them to <span className="font-mono text-xs">work/{t.track}/items.json</span>.
        </EmptyState>
      ) : (
        <div className="flex flex-col gap-16">
          <div className="flex flex-col gap-4 border-t border-foreground pt-4 md:flex-row md:items-center md:justify-between">
            <div role="group" aria-label="Filter by status" className="flex flex-wrap gap-x-5 gap-y-2">
              {(["all", ...WORK_STATUSES] as Filter[]).map((f) => (
                <button
                  key={f}
                  type="button"
                  aria-pressed={filter === f}
                  onClick={() => setFilter(f)}
                  className={cn(
                    "label-caps inline-flex items-center gap-1.5 border-b-2 pb-1 hover:text-foreground",
                    filter === f ? "border-foreground text-foreground" : "border-transparent",
                  )}
                >
                  {f !== "all" && (
                    <span aria-hidden className="font-mono normal-case">
                      {WORK_GLYPH[f]}
                    </span>
                  )}
                  {f === "all" ? "All" : WORK_STATUS_LABEL[f]}
                  <span className="font-mono tabular-nums">{counts[f]}</span>
                </button>
              ))}
            </div>
            <Input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search titles"
              aria-label="Search titles"
              className="h-9 rounded-none border-foreground shadow-none md:w-64"
            />
          </div>
          {phases.map((p, i) => (
            <PhaseTable key={p.phase.key} phase={p.phase} index={i} items={p.items} total={p.total} done={p.done} />
          ))}
          {orphans.length > 0 && (
            <PhaseTable
              phase={{ key: "", title: "Other" }}
              index={phases.length}
              items={orphans}
              total={orphans.length}
              done={orphans.filter((x) => x.status === "done" || x.status === "review_due").length}
            />
          )}
        </div>
      )}
    </>
  );
}

export function WorkTrackView({ id }: { id: string }) {
  const known = TRACKS.some((t) => t.id === id);
  const track = useWorkTrack(known ? id : "");

  if (!known) {
    return (
      <>
        <PageHeader index={2} back={back} title="Unknown track" />
        <ErrorState error={new Error(`There is no track called "${id}".`)} />
      </>
    );
  }
  if (track.isLoading) {
    return (
      <>
        <PageHeader index={2} back={back} title={trackName(id)} />
        <LoadingBlock rows={6} />
      </>
    );
  }
  if (track.error || !track.data) {
    return (
      <>
        <PageHeader index={2} back={back} title={trackName(id)} />
        <ErrorState error={track.error} retry={() => track.refetch()} />
      </>
    );
  }
  return <Detail t={track.data} />;
}
