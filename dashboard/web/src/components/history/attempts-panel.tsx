"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { EmptyState, ErrorState, LoadingBlock, StatusMark } from "@/components/swiss";
import { useAttempts } from "@/lib/queries";
import { STATUS_LABEL, TRACKS, fmtDateTime, fmtDuration, resultHref, trackName } from "@/lib/format";
import type { AttemptStatus, TrackId } from "@/lib/types";
import { NativeSelect, Pager, numClass, tdClass, thClass } from "./controls";

const STATUSES: AttemptStatus[] = ["passed", "failed", "violation", "timeout", "abandoned"];
const PAGE = 50;

export function AttemptsPanel() {
  const attempts = useAttempts();
  const router = useRouter();
  const [track, setTrack] = useState<TrackId | "">("");
  const [status, setStatus] = useState<AttemptStatus | "">("");
  const [page, setPage] = useState(0);

  const filtered = useMemo(
    () => (attempts.data ?? []).filter((a) => (!track || a.track === track) && (!status || a.status === status)),
    [attempts.data, track, status],
  );
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const current = Math.min(page, pages - 1);
  const rows = filtered.slice(current * PAGE, (current + 1) * PAGE);
  const passed = filtered.filter((a) => a.status === "passed").length;

  return (
    <div className="flex flex-col gap-8">
      <div className="grid grid-cols-12 gap-4 lg:flex lg:items-end">
        <div className="col-span-12 flex flex-col gap-1.5 sm:col-span-6 lg:w-44">
          <label htmlFor="a-track" className="label-caps text-foreground">
            Track
          </label>
          <NativeSelect
            id="a-track"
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
        <div className="col-span-12 flex flex-col gap-1.5 sm:col-span-6 lg:w-44">
          <label htmlFor="a-status" className="label-caps text-foreground">
            Result
          </label>
          <NativeSelect
            id="a-status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as AttemptStatus | "");
              setPage(0);
            }}
          >
            <option value="">All results</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </NativeSelect>
        </div>
      </div>

      {attempts.isPending ? (
        <LoadingBlock rows={6} />
      ) : attempts.isError ? (
        <ErrorState error={attempts.error} retry={() => attempts.refetch()} />
      ) : !attempts.data.length ? (
        <EmptyState title="No attempts yet">
          Open a track and start a quiz. Every attempt, including violations, is listed here.
        </EmptyState>
      ) : (
        <div>
          <p className="mb-4 border-t border-foreground pt-4 text-sm" aria-live="polite">
            <span className="font-semibold tabular-nums">{filtered.length}</span>{" "}
            {filtered.length === 1 ? "attempt" : "attempts"}, <span className="font-semibold tabular-nums">{passed}</span> passed
            {filtered.length !== attempts.data.length && (
              <span className="text-muted-foreground"> · filtered from {attempts.data.length}</span>
            )}
          </p>
          {filtered.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[56rem] text-sm">
                <thead>
                  <tr>
                    <th scope="col" className={thClass}>Finished</th>
                    <th scope="col" className={thClass}>Topic</th>
                    <th scope="col" className={thClass}>Track</th>
                    <th scope="col" className={thClass}>Result</th>
                    <th scope="col" className={`${thClass} ${numClass}`}>Score</th>
                    <th scope="col" className={`${thClass} ${numClass}`}>Questions</th>
                    <th scope="col" className={`${thClass} ${numClass}`}>Time</th>
                    <th scope="col" className={thClass}>Violation</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((a) => (
                    <tr
                      key={a.id}
                      className="cursor-pointer hover:bg-[var(--paper)]"
                      onClick={() => router.push(resultHref(a.id))}
                    >
                      <td className={`${tdClass} whitespace-nowrap tabular-nums`}>{fmtDateTime(a.finished)}</td>
                      <td className={`${tdClass} max-w-72`}>
                        <Link
                          href={resultHref(a.id)}
                          className="block truncate font-medium underline-offset-4 hover:underline"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {a.title}
                        </Link>
                      </td>
                      <td className={`${tdClass} whitespace-nowrap text-muted-foreground`}>{trackName(a.track)}</td>
                      <td className={tdClass}>
                        <StatusMark status={a.status} />
                      </td>
                      <td className={`${tdClass} ${numClass} font-mono`}>{Math.round(a.score)}%</td>
                      <td className={`${tdClass} ${numClass}`}>{a.questions || "—"}</td>
                      <td className={`${tdClass} ${numClass} whitespace-nowrap`}>{fmtDuration(a.duration_s)}</td>
                      <td className={`${tdClass} max-w-56 truncate text-xs text-muted-foreground`} title={a.violation ?? undefined}>
                        {a.violation ?? ""}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState title="No attempts match">Change the track or result filter.</EmptyState>
          )}
          <Pager page={current} pages={pages} onPage={setPage} total={filtered.length} size={PAGE} />
        </div>
      )}
    </div>
  );
}
