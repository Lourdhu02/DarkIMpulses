"use client";

import { useMemo, useState } from "react";
import { subDays } from "date-fns";
import { Download, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState, ErrorState, LoadingBlock, Notice } from "@/components/swiss";
import { useDeleteSession, useSessions, useTopics } from "@/lib/queries";
import { TRACKS, fmtDate, fmtDateTime, fmtDuration, fmtTime, trackName } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Session, TrackId } from "@/lib/types";
import { NativeSelect, Pager, fieldClass, numClass, outlineBtn, solidBtn, tdClass, thClass } from "./controls";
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
      <DialogContent className="gap-6 rounded-none border border-foreground p-6 ring-0 sm:max-w-md">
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
        <div className="flex justify-end gap-2 border-t border-border pt-4">
          <Button type="button" variant="outline" className={outlineBtn} onClick={close}>
            Cancel
          </Button>
          <Button
            type="button"
            className={solidBtn}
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
            {del.isPending ? "Deleting…" : "Delete"}
          </Button>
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

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="grid w-full grid-cols-12 gap-x-4 gap-y-4 lg:w-auto lg:flex lg:flex-wrap lg:items-end">
          <div className="col-span-12 flex flex-col gap-1.5 sm:col-span-4 lg:w-44">
            <label htmlFor="f-track" className="label-caps text-foreground">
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
          <div className="col-span-12 flex flex-col gap-1.5 sm:col-span-8 lg:w-64">
            <label htmlFor="f-search" className="label-caps text-foreground">
              Search note or topic
            </label>
            <input
              id="f-search"
              type="search"
              className={fieldClass}
              placeholder="e.g. joins"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(0);
              }}
            />
          </div>
          <fieldset className="col-span-12 flex flex-col gap-1.5">
            <legend className="label-caps mb-1.5 text-foreground">Range</legend>
            <div className="flex">
              {RANGES.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  aria-pressed={range === r.id}
                  onClick={() => {
                    setRange(r.id);
                    setPage(0);
                  }}
                  className={cn(
                    "-ml-px h-9 border border-foreground px-3 text-sm first:ml-0",
                    range === r.id ? "bg-foreground text-background" : "hover:bg-[var(--paper)]",
                  )}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </fieldset>
        </div>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            className={outlineBtn}
            disabled={!filtered.length}
            onClick={() => downloadSessionsCsv(filtered, titles)}
          >
            <Download strokeWidth={1.5} />
            Export CSV
          </Button>
          <Button type="button" className={solidBtn} onClick={openNew}>
            <Plus strokeWidth={1.5} />
            Add session
          </Button>
        </div>
      </div>

      {sessions.isPending ? (
        <LoadingBlock rows={6} />
      ) : sessions.isError ? (
        <ErrorState error={sessions.error} retry={() => sessions.refetch()} />
      ) : !sessions.data.length ? (
        <EmptyState title="No sessions yet">Start the timer on Today, or add a past session with Add session.</EmptyState>
      ) : (
        <div>
          <p className="mb-4 border-t border-foreground pt-4 text-sm" aria-live="polite">
            <span className="font-semibold tabular-nums">{filtered.length}</span>{" "}
            {filtered.length === 1 ? "session" : "sessions"},{" "}
            <span className="font-semibold tabular-nums">{fmtDuration(totalSeconds)}</span> in total
            {filtered.length !== sessions.data.length && (
              <span className="text-muted-foreground"> · filtered from {sessions.data.length}</span>
            )}
          </p>
          {filtered.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[56rem] text-sm">
                <thead>
                  <tr>
                    <th scope="col" className={thClass}>Date</th>
                    <th scope="col" className={thClass}>Time</th>
                    <th scope="col" className={thClass}>Track</th>
                    <th scope="col" className={thClass}>Topic</th>
                    <th scope="col" className={`${thClass} ${numClass}`}>Duration</th>
                    <th scope="col" className={thClass}>Note</th>
                    <th scope="col" className={thClass}>Source</th>
                    <th scope="col" className={thClass}>
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((s) => (
                    <tr key={s.id} className="group hover:bg-[var(--paper)]">
                      <td className={`${tdClass} whitespace-nowrap tabular-nums`}>{fmtDate(s.start)}</td>
                      <td className={`${tdClass} font-mono text-xs tabular-nums`}>{fmtTime(s.start)}</td>
                      <td className={`${tdClass} whitespace-nowrap`}>{trackName(s.track)}</td>
                      <td className={`${tdClass} max-w-56 truncate`}>
                        {s.topic ? titles[s.topic] ?? s.topic : <span className="text-muted-foreground">—</span>}
                      </td>
                      <td className={`${tdClass} ${numClass} whitespace-nowrap font-medium`}>{fmtDuration(s.seconds)}</td>
                      <td className={`${tdClass} max-w-72 truncate text-muted-foreground`} title={s.note || undefined}>
                        {s.note}
                      </td>
                      <td className={`${tdClass} text-xs text-muted-foreground`}>{s.source === "timer" ? "Timer" : "Manual"}</td>
                      <td className={`${tdClass} whitespace-nowrap text-right`}>
                        <button
                          type="button"
                          className="px-2 py-1 text-xs font-medium underline-offset-4 hover:underline"
                          onClick={() => {
                            setEditing(s);
                            setFormOpen(true);
                          }}
                          aria-label={`Edit session from ${fmtDateTime(s.start)}`}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="px-2 py-1 text-xs font-medium underline-offset-4 hover:underline"
                          onClick={() => setDeleting(s)}
                          aria-label={`Delete session from ${fmtDateTime(s.start)}`}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState title="No sessions match">Change the track, search text or range.</EmptyState>
          )}
          <Pager page={current} pages={pages} onPage={setPage} total={filtered.length} size={PAGE} />
        </div>
      )}

      <SessionDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        session={editing}
        defaultTrack={track || undefined}
      />
      <DeleteDialog session={deleting} onClose={() => setDeleting(null)} />
    </div>
  );
}
