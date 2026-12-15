"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowRight } from "lucide-react";
import { buttonClass, motion } from "@/components/kit";
import { EmptyState, ErrorState, LoadingBlock, StatusMark } from "@/components/swiss";
import { useAttempts } from "@/lib/queries";
import { STATUS_LABEL, TRACKS, fmtDateTime, fmtDuration, resultHref, trackName } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AttemptStatus, TrackId } from "@/lib/types";
import { NativeSelect, Pager, Segmented, numClass, rowClass, rowMotion, tableWrap, tdClass, thClass } from "./controls";

const STATUSES: AttemptStatus[] = ["passed", "failed", "violation", "timeout", "abandoned"];
const STATUS_OPTIONS: { id: AttemptStatus | ""; label: string }[] = [
  { id: "", label: "All results" },
  ...STATUSES.map((s) => ({ id: s, label: STATUS_LABEL[s] })),
];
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

  const clear = () => {
    setTrack("");
    setStatus("");
    setPage(0);
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="surface flex flex-wrap items-center gap-3 p-3">
        <div className="w-full sm:w-44">
          <label htmlFor="a-track" className="sr-only">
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
        <Segmented
          id="attempt-status"
          label="Result"
          options={STATUS_OPTIONS}
          value={status}
          onChange={(s) => {
            setStatus(s);
            setPage(0);
          }}
          className="max-w-full"
        />
      </div>

      {attempts.isPending ? (
        <div className="surface p-5">
          <LoadingBlock rows={6} />
        </div>
      ) : attempts.isError ? (
        <ErrorState error={attempts.error} retry={() => attempts.refetch()} />
      ) : !attempts.data.length ? (
        <EmptyState title="No attempts yet">
          Open a track and start a quiz. Every attempt, including violations, is listed here.
          <div>
            <Link href="/tracks/" className={buttonClass("solid", "sm", "mt-3")}>
              Open quizzes
              <ArrowRight className="size-3.5" />
            </Link>
          </div>
        </EmptyState>
      ) : (
        <div className="surface overflow-hidden">
          <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1 border-b border-border px-5 py-3.5 text-sm" aria-live="polite">
            <span>
              <span className="font-mono font-semibold tabular-nums">{filtered.length}</span>{" "}
              {filtered.length === 1 ? "attempt" : "attempts"},{" "}
              <span className="font-mono font-semibold tabular-nums text-ocean-deep">{passed}</span> passed
            </span>
            {filtered.length !== attempts.data.length && (
              <span className="text-xs text-muted-foreground">filtered from {attempts.data.length}</span>
            )}
          </p>
          {filtered.length ? (
            <div className={tableWrap}>
              <table className="w-full min-w-[56rem] border-separate border-spacing-0 text-sm">
                <thead>
                  <tr>
                    <th scope="col" className={thClass}>Finished</th>
                    <th scope="col" className={thClass}>Topic</th>
                    <th scope="col" className={thClass}>Track</th>
                    <th scope="col" className={thClass}>Result</th>
                    <th scope="col" className={cn(thClass, numClass)}>Score</th>
                    <th scope="col" className={cn(thClass, numClass)}>Questions</th>
                    <th scope="col" className={cn(thClass, numClass)}>Time</th>
                    <th scope="col" className={thClass}>Violation</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((a, i) => (
                    <motion.tr key={a.id} className={cn(rowClass, "cursor-pointer")} onClick={() => router.push(resultHref(a.id))} {...rowMotion(i)}>
                      <td className={cn(tdClass, "whitespace-nowrap tabular-nums")}>{fmtDateTime(a.finished)}</td>
                      <td className={cn(tdClass, "max-w-72")}>
                        <Link
                          href={resultHref(a.id)}
                          className="block truncate font-medium underline-offset-4 transition-colors hover:text-ocean-deep hover:underline group-hover:text-ocean-deep"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {a.title}
                        </Link>
                      </td>
                      <td className={cn(tdClass, "whitespace-nowrap text-muted-foreground")}>{trackName(a.track)}</td>
                      <td className={tdClass}>
                        <StatusMark status={a.status} />
                      </td>
                      <td className={cn(tdClass, numClass, "font-mono text-[0.8125rem] font-medium")}>{Math.round(a.score)}%</td>
                      <td className={cn(tdClass, numClass)}>{a.questions || "—"}</td>
                      <td className={cn(tdClass, numClass, "whitespace-nowrap font-mono text-[0.8125rem]")}>{fmtDuration(a.duration_s)}</td>
                      <td className={cn(tdClass, "max-w-56 truncate text-xs text-cherry-deep")} title={a.violation ?? undefined}>
                        {a.violation ?? ""}
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-5">
              <EmptyState title="No attempts match">
                Change the track or result filter.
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
    </div>
  );
}
