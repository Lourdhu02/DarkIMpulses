"use client";

import Link from "next/link";
import { useState } from "react";
import { parseISO, startOfWeek } from "date-fns";
import {
  EmptyState,
  ErrorState,
  LoadingBlock,
  Meter,
  Section,
  Stat,
  Tag,
} from "@/components/swiss";
import { usePractice } from "@/lib/queries";
import { fmtDate, trackHref, trackName } from "@/lib/format";
import type { PracticeItem, TrackId } from "@/lib/types";

const LIMIT = 6;

const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : "—");

function counts(items: PracticeItem[]) {
  const map = new Map<string, number>();
  for (const i of items)
    map.set(i.group || "Other", (map.get(i.group || "Other") ?? 0) + 1);
  return [...map.entries()].sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
  );
}

export function PracticeLog({
  track,
  compact,
}: {
  track?: TrackId;
  compact?: boolean;
}) {
  const practice = usePractice();
  const [all, setAll] = useState(false);

  if (practice.isLoading) {
    return (
      <Section label="Problems solved" className="col-span-12">
        <LoadingBlock rows={3} />
      </Section>
    );
  }
  if (practice.error || !practice.data) {
    return (
      <Section label="Problems solved" className="col-span-12">
        <ErrorState error={practice.error} retry={() => practice.refetch()} />
      </Section>
    );
  }

  const items = track
    ? practice.data.items.filter((i) => i.track === track)
    : practice.data.items;
  if (track && items.length === 0) return null;

  const weekStart = startOfWeek(parseISO(practice.data.today), {
    weekStartsOn: 1,
  });
  const thisWeek = items.filter((i) => parseISO(i.first) >= weekStart).length;
  const known = items.filter((i) => i.assisted !== null);
  const solo = known.filter((i) => i.assisted === false).length;
  const groups = counts(items);
  const top = groups[0]?.[1] ?? 0;
  const limit = compact && !all ? LIMIT : Infinity;
  const shown = items.slice(0, limit);

  return (
    <Section
      label="Problems solved"
      title={String(items.length)}
      className="col-span-12"
      actions={
        compact && items.length > 0 ? (
          <Link
            href={trackHref("dsa")}
            className="text-sm font-medium underline underline-offset-4"
          >
            DSA track →
          </Link>
        ) : undefined
      }
    >
      {items.length === 0 ? (
        <EmptyState title="Nothing logged yet">
          Each row with a first-solved date in dsa, system-design, postgresql or
          bash review.csv, or ai and python rebuild.csv, shows up here.
        </EmptyState>
      ) : (
        <div className="grid grid-cols-12 gap-x-6 gap-y-10">
          <div className="col-span-12 flex flex-col gap-8 lg:col-span-4">
            <div className="grid grid-cols-3 gap-6">
              <Stat label="Total" value={items.length} size="md" />
              <Stat label="This week" value={thisWeek} size="md" />
              <Stat
                label="Unaided"
                value={
                  known.length ? Math.round((100 * solo) / known.length) : "—"
                }
                unit={known.length ? "%" : undefined}
                size="md"
              />
            </div>
            <div>
              <div className="label-caps mb-3">
                {track === "dsa" || !track ? "By pattern" : "By phase"}
              </div>
              <ul className="flex flex-col gap-2.5">
                {groups.map(([name, n]) => (
                  <li
                    key={name}
                    className="grid grid-cols-[minmax(0,9rem)_1fr_2rem] items-center gap-3 text-sm"
                  >
                    <span className="truncate">{name}</span>
                    <Meter value={n} max={top} />
                    <span className="numeral text-right font-mono text-xs">
                      {n}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="col-span-12 overflow-x-auto lg:col-span-8">
            <table className="w-full min-w-[640px] border-collapse text-sm">
              <thead>
                <tr className="label-caps border-b border-foreground text-left">
                  <th className="py-2 pr-4 font-normal">Problem</th>
                  {!track && <th className="py-2 pr-4 font-normal">Track</th>}
                  <th className="py-2 pr-4 font-normal">Level</th>
                  <th className="py-2 pr-4 font-normal">Solved</th>
                  <th className="py-2 pr-4 font-normal">Next review</th>
                  <th className="py-2 text-right font-normal">Help</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((i) => (
                  <tr
                    key={`${i.source}-${i.id}-${i.name}`}
                    className="border-b border-border align-baseline"
                  >
                    <td className="py-3 pr-4">
                      <div className="font-medium">{i.name}</div>
                      <div className="mt-0.5 flex gap-2 text-xs text-muted-foreground">
                        {i.id && <span className="font-mono">#{i.id}</span>}
                        {i.group && <span>{i.group}</span>}
                        {i.step !== null && <span>· step {i.step}</span>}
                      </div>
                    </td>
                    {!track && (
                      <td className="py-3 pr-4">
                        <Link
                          href={trackHref(i.track)}
                          className="hover:underline hover:underline-offset-4"
                        >
                          {trackName(i.track)}
                        </Link>
                      </td>
                    )}
                    <td className="py-3 pr-4">{cap(i.difficulty)}</td>
                    <td className="py-3 pr-4 font-mono text-xs">
                      {fmtDate(i.first)}
                    </td>
                    <td className="py-3 pr-4">
                      {i.next ? (
                        i.due ? (
                          <Tag solid>Due {fmtDate(i.next)}</Tag>
                        ) : (
                          <span className="font-mono text-xs">
                            {fmtDate(i.next)}
                          </span>
                        )
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="py-3 text-right text-xs">
                      {i.assisted === null
                        ? "—"
                        : i.assisted
                          ? "Assisted"
                          : "Unaided"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {compact && items.length > LIMIT && (
              <button
                type="button"
                onClick={() => setAll(!all)}
                className="mt-4 text-sm font-medium underline underline-offset-4 hover:text-[var(--graphite)]"
              >
                {all ? "Show fewer" : `Show all ${items.length}`}
              </button>
            )}
          </div>
        </div>
      )}
    </Section>
  );
}
