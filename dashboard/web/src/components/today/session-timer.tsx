"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Section } from "@/components/swiss";
import { useLiveTimer } from "@/hooks/use-live-timer";
import { useTimerAction, useTopics } from "@/lib/queries";
import { TRACKS, fmtClock, fmtDateTime, fmtDuration, trackName } from "@/lib/format";
import type { Session, TrackId } from "@/lib/types";
import { cn } from "@/lib/utils";

export interface Draft {
  track: TrackId | "";
  topic: string;
  note: string;
}

const NO_TOPIC = "__none__";
const trigger = "h-9 w-full rounded-none border-foreground px-3 shadow-none";
const content = "rounded-none border border-foreground shadow-none ring-0";
const primary = "h-9 rounded-none px-4";
const secondary = "h-9 rounded-none border-foreground px-4";

export function SessionTimer({ draft, setDraft }: { draft: Draft; setDraft: (d: Draft) => void }) {
  const { timer, elapsed, isLoading } = useLiveTimer();
  const topics = useTopics();
  const action = useTimerAction();
  const [confirm, setConfirm] = useState(false);

  const titles = useMemo(() => {
    const out: Record<string, string> = {};
    for (const list of Object.values(topics.data?.tracks ?? {})) for (const t of list) out[t.topic] = t.title;
    return out;
  }, [topics.data]);

  const fail = (err: unknown) => toast.error(err instanceof Error ? err.message : "Request failed");

  const start = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.track) return;
    action.mutate(
      { action: "start", body: { track: draft.track, topic: draft.topic || null, note: draft.note } },
      {
        onSuccess: () => {
          toast.success(`Session started: ${trackName(draft.track)}`);
          setDraft({ track: "", topic: "", note: "" });
        },
        onError: fail,
      },
    );
  };

  const stop = (discard: boolean) =>
    action.mutate(
      { action: "stop", body: discard ? { discard: true } : {} },
      {
        onSuccess: (data) => {
          setConfirm(false);
          const session = "session" in data ? (data.session as Session | null) : null;
          if (discard) toast.success("Session discarded");
          else if (session) toast.success(`Saved ${fmtDuration(session.seconds)} of ${trackName(session.track)}`);
          else toast("Session stopped; nothing to save");
        },
        onError: fail,
      },
    );

  const toggle = () =>
    action.mutate(
      { action: timer?.running ? "pause" : "resume" },
      { onSuccess: (t) => toast.success("active" in t && t.running ? "Resumed" : "Paused"), onError: fail },
    );

  const active = !!timer?.active;
  const options = draft.track ? (topics.data?.tracks[draft.track] ?? []) : [];

  return (
    <Section
      label="Session"
      title={active ? (timer?.running ? "Recording" : "Paused") : "Not running"}
      className="col-span-12"
    >
      <div className="grid grid-cols-12 gap-x-6 gap-y-8">
        <div className="col-span-12 lg:col-span-7">
          <div
            role="timer"
            aria-label="Elapsed time"
            className={cn(
              "font-mono text-5xl leading-none tracking-[-0.04em] tabular-nums sm:text-6xl lg:text-7xl",
              !active && "text-[var(--ash)]",
              active && !timer?.running && "text-[var(--graphite)]",
            )}
          >
            {fmtClock(active ? elapsed : 0)}
          </div>
          {active && timer ? (
            <div className="mt-6 flex flex-col gap-1">
              <div className="flex flex-wrap items-baseline gap-x-3 text-lg font-semibold tracking-[-0.01em]">
                <span className={cn("h-2 w-2 self-center bg-foreground", timer.running && "animate-pulse")} aria-hidden />
                {trackName(timer.track)}
                {timer.topic && (
                  <span className="font-normal text-muted-foreground">/ {titles[timer.topic] ?? timer.topic}</span>
                )}
              </div>
              {timer.note && <p className="text-sm text-muted-foreground">{timer.note}</p>}
              <p className="text-xs text-muted-foreground">
                {timer.started && `Started ${fmtDateTime(timer.started)}. `}
                The server keeps time, so reloading is safe.
              </p>
            </div>
          ) : (
            <p className="mt-6 max-w-[48ch] text-sm text-muted-foreground">
              {isLoading ? "Checking the timer." : "Pick a track and start. Time is saved as a session when you stop."}
            </p>
          )}
        </div>

        <div className="col-span-12 lg:col-span-5">
          {active ? (
            <div className="flex flex-col gap-3 border-l-2 border-foreground pl-5">
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant={timer?.running ? "outline" : "default"}
                  className={timer?.running ? secondary : primary}
                  disabled={action.isPending}
                  onClick={toggle}
                >
                  {timer?.running ? "Pause" : "Resume"}
                </Button>
                <Button
                  type="button"
                  className={primary}
                  disabled={action.isPending}
                  onClick={() => stop(false)}
                >
                  Stop and save
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="h-9 rounded-none px-4 underline-offset-4 hover:bg-transparent hover:underline"
                  disabled={action.isPending}
                  onClick={() => setConfirm(true)}
                >
                  Discard
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">Stop and save logs the elapsed time to {trackName(timer?.track)}.</p>
            </div>
          ) : (
            <form onSubmit={start} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="timer-track" className="label-caps">
                  Track
                </Label>
                <Select
                  value={draft.track || undefined}
                  onValueChange={(v) => setDraft({ ...draft, track: v as TrackId, topic: "" })}
                >
                  <SelectTrigger id="timer-track" className={trigger}>
                    <SelectValue placeholder="Choose a track" />
                  </SelectTrigger>
                  <SelectContent className={content}>
                    {TRACKS.map((t) => (
                      <SelectItem key={t.id} value={t.id} className="rounded-none">
                        {t.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="timer-topic" className="label-caps">
                  Topic <span className="font-normal normal-case tracking-normal">(optional)</span>
                </Label>
                <Select
                  value={draft.topic || NO_TOPIC}
                  onValueChange={(v) => setDraft({ ...draft, topic: v === NO_TOPIC ? "" : v })}
                  disabled={!draft.track}
                >
                  <SelectTrigger id="timer-topic" className={trigger}>
                    <SelectValue placeholder="No specific topic" />
                  </SelectTrigger>
                  <SelectContent className={content}>
                    <SelectItem value={NO_TOPIC} className="rounded-none">
                      No specific topic
                    </SelectItem>
                    {options.map((t) => (
                      <SelectItem key={t.topic} value={t.topic} className="rounded-none">
                        <span className="font-mono text-xs text-muted-foreground">{String(t.order).padStart(2, "0")}</span>
                        {t.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <Label htmlFor="timer-note" className="label-caps">
                  Note <span className="font-normal normal-case tracking-normal">(optional)</span>
                </Label>
                <Input
                  id="timer-note"
                  value={draft.note}
                  maxLength={200}
                  placeholder="What are you working on?"
                  onChange={(e) => setDraft({ ...draft, note: e.target.value })}
                  className="h-9 rounded-none border-foreground shadow-none"
                />
              </div>
              <div className="sm:col-span-2">
                <Button
                  id="timer-start"
                  type="submit"
                  className="h-11 w-full rounded-none px-6 text-[0.9375rem] sm:w-auto"
                  disabled={!draft.track || action.isPending}
                >
                  Start session
                </Button>
              </div>
            </form>
          )}
        </div>
      </div>

      <Dialog open={confirm} onOpenChange={setConfirm}>
        <DialogContent className="rounded-none border border-foreground p-6 shadow-none ring-0">
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold tracking-[-0.01em]">Discard this session?</DialogTitle>
            <DialogDescription>
              {fmtClock(elapsed)} of {trackName(timer?.track)} will not be saved. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mx-0 mb-0 gap-2 rounded-none border-t-0 bg-transparent p-0 pt-2">
            <DialogClose asChild>
              <Button type="button" variant="outline" className={secondary}>
                Keep recording
              </Button>
            </DialogClose>
            <Button type="button" className={primary} disabled={action.isPending} onClick={() => stop(true)}>
              Discard session
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Section>
  );
}
