"use client";

import Link from "next/link";
import { EmptyState, ErrorState, LoadingBlock, Section, Tag } from "@/components/swiss";
import { useUpNext } from "@/lib/queries";
import { WORK_TYPE_LABEL, fmtDate, itemHref, trackName } from "@/lib/format";
import type { PlanState, WorkSlim } from "@/lib/types";
import { metaLine, outlineButton, solidButton, useStartItem } from "@/components/work/work-shared";

const REASON: Record<NonNullable<WorkSlim["reason"]>, string> = {
  review: "Review due",
  in_progress: "In progress",
  next: "Next",
};

function Row({ item, planned, floor }: { item: WorkSlim; planned?: string; floor?: boolean }) {
  const { start, pending, variables } = useStartItem();
  const busy = pending && variables?.body.id === item.id;
  const reason = item.reason ?? "next";
  return (
    <li className="grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-3 border-b border-border py-4">
      <div className="min-w-0">
        <div className="mb-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="label-caps text-foreground">{trackName(item.track)}</span>
          <Tag>{WORK_TYPE_LABEL[item.type] ?? item.type}</Tag>
          {planned !== undefined ? (
            <Tag solid>Planned{planned ? ` ${planned}` : ""}</Tag>
          ) : floor ? (
            <Tag>Floor</Tag>
          ) : (
            <Tag solid={reason === "review"}>{REASON[reason]}</Tag>
          )}
        </div>
        <Link
          href={itemHref(item.id)}
          className="block truncate text-lg font-semibold tracking-[-0.01em] hover:underline hover:underline-offset-4"
        >
          {item.title}
        </Link>
        <div className="mt-0.5 text-xs text-muted-foreground">
          {metaLine([
            floor ? "shortest item, for a bad day" : null,
            item.phase_title,
            item.difficulty,
            item.minutes ? `${item.minutes} min` : null,
            !floor && reason === "review" && item.next_review ? `due ${fmtDate(item.next_review)}` : null,
          ])}
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Link href={itemHref(item.id)} aria-label={`Open ${item.title}`} className={outlineButton}>
          Open
        </Link>
        <button
          type="button"
          onClick={() => start(item.id, item.title)}
          disabled={busy}
          aria-label={`Start ${item.title}`}
          className={solidButton}
        >
          Start
        </button>
      </div>
    </li>
  );
}

export function UpNext({ plan }: { plan?: PlanState | null }) {
  const next = useUpNext();
  const planned = plan?.is_today ? plan.item : null;
  const items = (next.data?.items ?? []).filter((it) => it.id !== planned?.id);
  const floor = next.data?.floor ?? null;
  const count = items.length + (planned ? 1 : 0);
  const empty = count === 0 && !floor;
  return (
    <Section
      label="Up next"
      title={next.data ? `${count} ${count === 1 ? "track" : "tracks"} with work waiting` : undefined}
      className="col-span-12"
      actions={
        <Link href="/work/" className="text-sm font-medium underline-offset-4 hover:underline">
          All work →
        </Link>
      }
    >
      {next.isLoading ? (
        <LoadingBlock rows={3} />
      ) : next.error ? (
        <ErrorState error={next.error} retry={() => next.refetch()} />
      ) : empty ? (
        <EmptyState title="Nothing waiting">Every item in every track is done or skipped.</EmptyState>
      ) : (
        <ul className="flex flex-col">
          {planned && <Row key={`plan-${planned.id}`} item={planned} planned={plan?.time ?? ""} />}
          {items.map((it) => (
            <Row key={it.id} item={it} />
          ))}
          {floor && <Row key={`floor-${floor.id}`} item={floor} floor />}
        </ul>
      )}
    </Section>
  );
}
