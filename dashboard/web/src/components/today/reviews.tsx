"use client";

import Link from "next/link";
import { useState } from "react";
import { RefreshCcw, Repeat } from "lucide-react";
import { Chip, Panel, PanelHeader, buttonClass } from "@/components/kit";
import { WORK_TYPE_LABEL, fmtShortDate, itemHref, quizHref, trackName } from "@/lib/format";
import type { DueReview, TopicView } from "@/lib/types";
import { cn } from "@/lib/utils";

const LIMIT = 6;

export function DueReviews({ items, className }: { items: DueReview[]; className?: string }) {
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, LIMIT);
  return (
    <Panel className={className}>
      <PanelHeader
        label="Due reviews"
        icon={<Repeat className={cn("size-4", items.length ? "text-cherry" : "text-steel")} />}
        actions={<Chip tone={items.length ? "cherry" : "neutral"}>{items.length}</Chip>}
      />
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nothing due. Finished items come back here after 1, 3, 7, 14, 30 and 60 days.
        </p>
      ) : (
        <>
          <ul className="divide-y divide-border">
            {shown.map((r) => (
              <li key={`${r.source}-${r.id}`}>
                <Link href={itemHref(r.id)} className="group -mx-2 flex items-center gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-paper">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium group-hover:text-ocean-deep">{r.name || r.id}</span>
                    <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                      {WORK_TYPE_LABEL[r.kind] ?? r.kind} · {r.source.replace("work/", "")} · due {fmtShortDate(r.due)}
                    </span>
                  </span>
                  <Chip tone={r.overdue_days > 0 ? "cherry" : "neutral"}>{r.overdue_days > 0 ? `${r.overdue_days} d overdue` : "Due today"}</Chip>
                </Link>
              </li>
            ))}
          </ul>
          {items.length > LIMIT && (
            <button type="button" onClick={() => setAll(!all)} className={buttonClass("ghost", "sm", "mt-3")}>
              {all ? "Show fewer" : `Show all ${items.length}`}
            </button>
          )}
        </>
      )}
    </Panel>
  );
}

export function Rechecks({ items, className }: { items: TopicView[]; className?: string }) {
  return (
    <Panel className={className}>
      <PanelHeader
        label="Quiz re-checks"
        icon={<RefreshCcw className={cn("size-4", items.length ? "text-cherry" : "text-steel")} />}
        actions={<Chip tone={items.length ? "cherry" : "neutral"}>{items.length}</Chip>}
      />
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">None waiting. A passed topic returns 30 days after the pass, then every 90 days.</p>
      ) : (
        <ul className="divide-y divide-border">
          {items.map((t) => (
            <li key={t.topic} className="flex items-center justify-between gap-4 py-2.5">
              <div className="min-w-0">
                <div className="truncate text-sm font-medium">{t.title}</div>
                <div className="mt-0.5 text-xs text-muted-foreground">
                  {trackName(t.track)}
                  {t.recheck_on && ` · due since ${fmtShortDate(t.recheck_on)}`}
                </div>
              </div>
              <Link href={quizHref(t.topic)} aria-label={`Re-check ${t.title}`} className={buttonClass("cherry", "sm")}>
                Re-check
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
