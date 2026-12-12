"use client";

import Link from "next/link";
import { useState } from "react";
import { EmptyState, Section, Tag } from "@/components/swiss";
import { fmtDate, quizHref, trackName } from "@/lib/format";
import type { DueReview, TopicView } from "@/lib/types";
import { linkButton } from "@/components/tracks/topic-action";
import { cn } from "@/lib/utils";

const LIMIT = 8;

export function DueReviews({ items }: { items: DueReview[] }) {
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, LIMIT);
  return (
    <Section label="Due reviews" title={String(items.length)} className="col-span-12 lg:col-span-7">
      {items.length === 0 ? (
        <EmptyState title="Nothing due">
          Rows appear here when their next review date arrives in the review and rebuild files: dsa, system-design,
          postgresql and bash review.csv, ai and python rebuild.csv.
        </EmptyState>
      ) : (
        <>
          <ul className="flex flex-col">
            {shown.map((r) => (
              <li
                key={`${r.source}-${r.id}`}
                className="grid grid-cols-[1fr_auto] items-baseline gap-x-4 gap-y-1 border-b border-border py-3"
              >
                <div className="min-w-0">
                  <div className="truncate text-[0.9375rem] font-medium">{r.name || r.id}</div>
                  <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2 text-xs text-muted-foreground">
                    <span className="label-caps">{r.kind}</span>
                    <span className="font-mono">{r.id}</span>
                    <span>· {r.source}</span>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1 text-right">
                  {r.overdue_days > 0 ? (
                    <Tag solid>{r.overdue_days} d overdue</Tag>
                  ) : (
                    <Tag>Due today</Tag>
                  )}
                  <span className="font-mono text-[0.6875rem] text-muted-foreground">{fmtDate(r.due)}</span>
                </div>
              </li>
            ))}
          </ul>
          {items.length > LIMIT && (
            <button
              type="button"
              onClick={() => setAll(!all)}
              className="mt-4 text-sm font-medium underline underline-offset-4 hover:text-[var(--graphite)]"
            >
              {all ? "Show fewer" : `Show all ${items.length}`}
            </button>
          )}
        </>
      )}
    </Section>
  );
}

export function Rechecks({ items }: { items: TopicView[] }) {
  return (
    <Section label="Re-checks due" title={String(items.length)} className="col-span-12 lg:col-span-5">
      {items.length === 0 ? (
        <EmptyState title="No re-checks waiting">
          A passed topic comes back here 30 days after the pass, then every 90 days.
        </EmptyState>
      ) : (
        <ul className="flex flex-col">
          {items.map((t) => (
            <li key={t.topic} className="flex items-center justify-between gap-4 border-b border-border py-3">
              <div className="min-w-0">
                <div className="truncate text-[0.9375rem] font-medium">{t.title}</div>
                <div className="mt-0.5 text-xs text-muted-foreground">
                  {trackName(t.track)}
                  {t.recheck_on && ` · due since ${fmtDate(t.recheck_on)}`}
                </div>
              </div>
              <Link
                href={quizHref(t.topic)}
                aria-label={`Re-check ${t.title}`}
                className={cn(linkButton, "border-foreground bg-foreground text-background hover:bg-[var(--charcoal)]")}
              >
                Re-check
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
