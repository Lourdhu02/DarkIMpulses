"use client";

import { useMemo, useState } from "react";
import { subDays } from "date-fns";
import { Download, Pencil, Plus, Search, Trash } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { buttonClass, motion } from "@/components/kit";
import { EmptyState, ErrorState, LoadingBlock, Notice, Tag } from "@/components/swiss";
import { useDeleteSession, useSessions, useTopics } from "@/lib/queries";
import { TRACKS, fmtDate, fmtDateTime, fmtDuration, fmtTime, trackName } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Session, TrackId } from "@/lib/types";
import {
  NativeSelect,
  OutcomeChip,
  Pager,
  Segmented,
  dialogClass,
  fieldClass,
  iconButton,
  numClass,
  rowClass,
  rowMotion,
  tableWrap,
  tdClass,
  thClass,
} from "./controls";
import { downloadSessionsCsv } from "./csv";
import { SessionDialog } from "./session-dialog";

const RANGES = [
  { id: "7", label: "7 days", days: 7 },
  { id: "30", label: "30 days", days: 30 },
  { id: "90", label: "90 days", days: 90 },
  { id: "all", label: "All", days: null },
] as const;

type RangeId = (typeof RANGES)[number]["id"];

const PAGE = 50;

function DeleteDialog({ session, onClose }: { session: Session | null; onClose: () => void }) {
  const del = useDeleteSession();
  const close = () => {
    del.reset();
    onClose();
  };
  return (
    <Dialog open={!!session} onOpenChange={(o) => !o && close()}>
      <DialogContent className={cn(dialogClass, "sm:max-w-md")}>
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold tracking-tight">Delete this session?</DialogTitle>
          <DialogDescription>
            {session &&
              `${trackName(session.track)}, ${fmtDuration(session.seconds)} on ${fmtDateTime(session.start)}. This cannot be undone.`}
          </DialogDescription>
        </DialogHeader>
        {del.isError && (
          <Notice tone="strong" title="Not deleted">
            {del.error.message}
          </Notice>
        )}
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className={buttonClass("outline", "md", "h-9")} onClick={close}>
            Cancel
          </button>
          <button
            type="button"
            className={buttonClass("cherry", "md", "h-9")}
            disabled={del.isPending}
            onClick={() =>
              session &&
              del.mutate(session.id, {
                onSuccess: () => {
                  toast.success("Session deleted");
                  close();
                },
              })
            }
          >
            <Trash className="size-4" />
            {del.isPending ? "Deleting…" : "Delete"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function SessionsPanel() {
  const sessions = useSessions();
  const topics = useTopics();
  const [track, setTrack] = useState<TrackId | "">("");
  const [query, setQuery] = useState("");
  const [range, setRange] = useState<RangeId>("all");
  const [page, setPage] = useState(0);
  const [editing, setEditing] = useState<Session | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<Session | null>(null);

  const titles = useMemo(() => {
    const out: Record<string, string> = {};
    for (const list of Object.values(topics.data?.tracks ?? {})) for (const t of list) out[t.topic] = t.title;
    return out;
  }, [topics.data]);

  const filtered = useMemo(() => {
    const days = RANGES.find((r) => r.id === range)?.days ?? null;
    const cut = days ? subDays(new Date(), days).getTime() : null;
    const q = query.trim().toLowerCase();
    return (sessions.data ?? []).filter((s) => {
      if (track && s.track !== track) return false;
      if (cut !== null && new Date(s.start).getTime() < cut) return false;
      if (q) {
        const hay = `${s.note} ${s.topic ?? ""} ${s.topic ? (titles[s.topic] ?? "") : ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [sessions.data, track, query, range, titles]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const current = Math.min(page, pages - 1);
  const rows = filtered.slice(current * PAGE, (current + 1) * PAGE);
  const totalSeconds = filtered.reduce((a, s) => a + s.seconds, 0);

  const openNew = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const clear = () => {
    setTrack("");
    setQuery("");
    setRange("all");
    setPage(0);
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="surface flex flex-wrap items-center gap-3 p-3">
        <div className="relative min-w-0 flex-1 basis-56">
          <label htmlFor="f-search" className="sr-only">
            Search note or topic
          </label>
          <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-steel" />
          <input
            id="f-search"
            type="search"
            className={cn(fieldClass, "pl-9")}
            placeholder="Search note or topic"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
          />
        </div>
        <div className="w-full sm:w-44">
          <label htmlFor="f-track" className="sr-only">
            Track
          </label>
          <NativeSelect
            id="f-track"
            value={track}
            onChange={(e) => {
              setTrack(e.target.value as TrackId | "");
              setPage(0);
            }}
          >
            <option value="">All tracks</option>
            {TRACKS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </NativeSelect>
        </div>
        <Segmented
          id="session-range"
          label="Range"
          options={RANGES}
          value={range}
          onChange={(r) => {
            setRange(r);
            setPage(0);
          }}
        />
        <div className="ml-auto flex gap-2">
          <button
            type="button"
            className={buttonClass("outline", "md", "h-9")}
            disabled={!filtered.length}
            onClick={() => downloadSessionsCsv(filtered, titles)}
          >
            <Download className="size-4" />
            Export CSV
          </button>
          <button type="button" className={buttonClass("solid", "md", "h-9")} onClick={openNew}>
            <Plus className="size-4" />
            Add session
          </button>
        </div>
      </div>

      {sessions.isPending ? (
        <div className="surface p-5">
          <LoadingBlock rows={6} />
        </div>
      ) : sessions.isError ? (
        <ErrorState error={sessions.error} retry={() => sessions.refetch()} />
      ) : !sessions.data.length ? (
        <EmptyState title="No sessions yet">
          Start the timer on Today, or add a past session here.
          <div>
            <button type="button" className={buttonClass("solid", "sm", "mt-3")} onClick={openNew}>
              <Plus className="size-3.5" />
              Add session
            </button>
          </div>
        </EmptyState>
      ) : (
        <div className="surface overflow-hidden">
          <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1 border-b border-border px-5 py-3.5 text-sm" aria-live="polite">
            <span>
              <span className="font-mono font-semibold tabular-nums">{filtered.length}</span>{" "}
              {filtered.length === 1 ? "session" : "sessions"},{" "}
              <span className="font-mono font-semibold tabular-nums text-ocean-deep">{fmtDuration(totalSeconds)}</span> in total
            </span>
            {filtered.length !== sessions.data.length && (
              <span className="text-xs text-muted-foreground">filtered from {sessions.data.length}</span>
            )}
          </p>
          {filtered.length ? (
            <div className={tableWrap}>
              <table className="w-full min-w-[60rem] border-separate border-spacing-0 text-sm">
                <thead>
                  <tr>
                    <th scope="col" className={thClass}>Date</th>
                    <th scope="col" className={thClass}>Time</th>
                    <th scope="col" className={thClass}>Track</th>
                    <th scope="col" className={thClass}>Topic</th>
                    <th scope="col" className={cn(thClass, numClass)}>Duration</th>
                    <th scope="col" className={thClass}>Outcome</th>
                    <th scope="col" className={thClass}>Note</th>
                    <th scope="col" className={thClass}>Source</th>
                    <th scope="col" className={thClass}>
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((s, i) => (
                    <motion.tr key={s.id} className={rowClass} {...rowMotion(i)}>
                      <td className={cn(tdClass, "whitespace-nowrap tabular-nums")}>{fmtDate(s.start)}</td>
                      <td className={cn(tdClass, "font-mono text-xs tabular-nums text-muted-foreground")}>{fmtTime(s.start)}</td>
                      <td className={cn(tdClass, "whitespace-nowrap font-medium")}>{trackName(s.track)}</td>
                      <td className={cn(tdClass, "max-w-56 truncate")}>
                        {s.topic ? titles[s.topic] ?? s.topic : <span className="text-muted-foreground">—</span>}
                      </td>
                      <td className={cn(tdClass, numClass, "whitespace-nowrap font-mono text-[0.8125rem] font-medium")}>{fmtDuration(s.seconds)}</td>
                      <td className={tdClass}>
                        <OutcomeChip outcome={s.outcome} />
                      </td>
                      <td className={cn(tdClass, "max-w-64 truncate text-muted-foreground")} title={s.note || undefined}>
                        {s.note}
                      </td>
                      <td className={tdClass}>
                        <Tag>{s.source === "timer" ? "Timer" : "Manual"}</Tag>
                      </td>
                      <td className={cn(tdClass, "whitespace-nowrap")}>
                        <div className="flex justify-end gap-1">
                          <button
                            type="button"
                            className={iconButton}
                            onClick={() => {
                              setEditing(s);
                              setFormOpen(true);
                            }}
                            aria-label={`Edit session from ${fmtDateTime(s.start)}`}
                          >
                            <Pencil className="size-4" />
                          </button>
                          <button
                            type="button"
                            className={cn(iconButton, "hover:bg-cherry-soft hover:text-cherry-deep")}
                            onClick={() => setDeleting(s)}
                            aria-label={`Delete session from ${fmtDateTime(s.start)}`}
                          >
                            <Trash className="size-4" />
                          </button>
                        </div>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-5">
              <EmptyState title="No sessions match">
                Change the track, search text or range.
                <div>
                  <button type="button" className={buttonClass("outline", "sm", "mt-3")} onClick={clear}>
                    Clear filters
                  </button>
                </div>
              </EmptyState>
            </div>
          )}
          <Pager page={current} pages={pages} onPage={setPage} total={filtered.length} size={PAGE} />
        </div>
      )}

      <SessionDialog open={formOpen} onOpenChange={setFormOpen} session={editing} defaultTrack={track || undefined} />
      <DeleteDialog session={deleting} onClose={() => setDeleting(null)} />
    </div>
  );
}
