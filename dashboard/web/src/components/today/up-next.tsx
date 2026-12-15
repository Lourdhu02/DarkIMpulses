"use client";

import Link from "next/link";
import { ArrowRight, ListChecks } from "lucide-react";
import { EmptyState, ErrorState, LoadingBlock, Tag } from "@/components/swiss";
import { Chip, Panel, PanelHeader, buttonClass } from "@/components/kit";
import { Carousel } from "@/components/kit/carousel";
import { useUpNext } from "@/lib/queries";
import { WORK_TYPE_LABEL, fmtShortDate, itemHref, trackName } from "@/lib/format";
import type { PlanState, WorkSlim } from "@/lib/types";
import { metaLine, useStartItem } from "@/components/work/work-shared";
import { cn } from "@/lib/utils";

const REASON: Record<NonNullable<WorkSlim["reason"]>, string> = {
  review: "Review due",
  in_progress: "In progress",
  next: "Next",
};

function NextCard({ item, planned, floor }: { item: WorkSlim; planned?: string; floor?: boolean }) {
  const { start, pending, variables } = useStartItem();
  const busy = pending && variables?.body.id === item.id;
  const reason = item.reason ?? "next";
  const review = !floor && planned === undefined && reason === "review";
  return (
    <article className={cn("lift flex h-full min-h-[188px] flex-col gap-3 rounded-xl border bg-card p-4", review ? "border-cherry-line" : "border-border")}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="label-caps text-foreground">{trackName(item.track)}</span>
        <Tag>{WORK_TYPE_LABEL[item.type] ?? item.type}</Tag>
        <span className="ml-auto">
          {planned !== undefined ? (
            <Chip tone="ink">Planned{planned ? ` ${planned}` : ""}</Chip>
          ) : floor ? (
            <Chip title="Shortest item, for a bad day">Floor</Chip>
          ) : (
            <Chip tone={review ? "cherry" : reason === "in_progress" ? "ocean" : "neutral"}>{REASON[reason]}</Chip>
          )}
        </span>
      </div>
      <Link href={itemHref(item.id)} className="line-clamp-2 text-[1.0625rem] font-semibold leading-snug tracking-[-0.01em] transition-colors hover:text-ocean-deep">
        {item.title}
      </Link>
      <div className="text-xs text-muted-foreground">
        {metaLine([
          item.phase_title,
          item.difficulty,
          item.minutes ? `${item.minutes} min` : null,
          review && item.next_review ? `due ${fmtShortDate(item.next_review)}` : null,
        ])}
      </div>
      <div className="mt-auto flex items-center gap-2 pt-1">
        <button
          type="button"
          onClick={() => start(item.id, item.title)}
          disabled={busy}
          aria-label={`Start ${item.title}`}
          className={buttonClass(review ? "cherry" : "solid", "sm", "flex-1")}
        >
          {review ? "Review" : reason === "in_progress" ? "Continue" : "Start"}
        </button>
        <Link href={itemHref(item.id)} aria-label={`Open ${item.title}`} className={buttonClass("outline", "sm")}>
          Open
        </Link>
      </div>
    </article>
  );
}

export function UpNext({ plan, className }: { plan?: PlanState | null; className?: string }) {
  const next = useUpNext();
  const planned = plan?.is_today ? plan.item : null;
  const items = (next.data?.items ?? []).filter((it) => it.id !== planned?.id);
  const floor = next.data?.floor ?? null;
  const count = items.length + (planned ? 1 : 0);
  const empty = count === 0 && !floor;

  const header = (
    <div className="flex items-center gap-2.5">
      <span className="grid size-7 place-items-center rounded-md bg-card text-foreground shadow-card">
        <ListChecks className="size-4 text-ocean" />
      </span>
      <h2 className="label-caps text-foreground">Up next</h2>
      {next.data && (
        <span className="hidden text-sm text-muted-foreground sm:inline">
          {count} {count === 1 ? "track" : "tracks"} with work waiting
        </span>
      )}
      <Link href="/work/" className="ml-2 inline-flex items-center gap-1 text-xs font-medium text-ocean-deep underline-offset-4 hover:underline">
        All work <ArrowRight className="size-3" />
      </Link>
    </div>
  );

  if (next.isLoading || next.error || empty) {
    return (
      <Panel className={className}>
        <PanelHeader label="Up next" icon={<ListChecks className="size-4 text-ocean" />} />
        {next.isLoading ? (
          <LoadingBlock rows={3} />
        ) : next.error ? (
          <ErrorState error={next.error} retry={() => next.refetch()} />
        ) : (
          <EmptyState title="Nothing waiting">Every item in every track is done or skipped.</EmptyState>
        )}
      </Panel>
    );
  }

  const slides = [
    ...(planned ? [<NextCard key={`plan-${planned.id}`} item={planned} planned={plan?.time ?? ""} />] : []),
    ...items.map((it) => <NextCard key={it.id} item={it} />),
    ...(floor ? [<NextCard key={`floor-${floor.id}`} item={floor} floor />] : []),
  ];

  return (
    <Carousel label="Up next" header={header} className={className} slideClassName="basis-[86%] sm:basis-[48%] lg:basis-[34%] 2xl:basis-[26%]">
      {slides}
    </Carousel>
  );
}
