"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { KeyValue, Notice, Section, Tag } from "@/components/swiss";
import { FocusRing } from "./focus-ring";
import { useChime } from "@/hooks/use-chime";
import { useLiveTimer } from "@/hooks/use-live-timer";
import { useMotivationAction, useSettings, useTimerAction, useTopics, useUpNext, useWorkItem } from "@/lib/queries";
import { TRACKS, fmtCountdown, fmtDateTime, fmtDuration, itemHref, pad, trackName } from "@/lib/format";
import type { Session, TimerStop, TrackId, WorkSlim } from "@/lib/types";
import { cn } from "@/lib/utils";

export interface Draft {
  track: TrackId | "";
  topic: string;
  note: string;
  item?: string;
  minutes?: string;
}

type Outcome = "completed" | "overtime" | "abandoned";
type Suggested = NonNullable<TimerStop["next"]>;

const NONE = "__none__";
const trigger = "h-10 w-full border-input bg-card px-3 shadow-none";
const content = "rounded-xl border border-border shadow-lift ring-0";
const primary = "h-10 rounded-lg px-5 transition-transform active:scale-[0.97]";
const secondary = "h-10 rounded-lg border-input bg-card px-5 transition-transform hover:border-foreground active:scale-[0.97]";
const ghost = "h-10 rounded-lg px-4 text-muted-foreground hover:bg-paper hover:text-foreground";
const field = "h-10 border-input bg-card shadow-none focus-visible:border-ocean";
const radio = "border-input shadow-none data-checked:border-ocean data-checked:bg-ocean";
const dialogContent = "rounded-2xl border border-border p-6 shadow-pop ring-0 sm:max-w-lg";
const dialogFooter = "mx-0 mb-0 gap-2 border-t-0 bg-transparent p-0 pt-2";

const OUTCOME_LABEL: Record<Outcome, string> = { completed: "Completed", overtime: "Overtime", abandoned: "Abandoned" };

const mmss = (s: number) => {
  const n = Math.max(0, Math.floor(s));
  return `${Math.floor(n / 60)}:${pad(n % 60)}`;
};

const blocksGlyphs = (done: number, every: number) => {
  const total = Math.max(1, every || 1);
  const filled = total > 0 ? done % total : done;
  const show = done > 0 && filled === 0 ? total : filled;
  return "■".repeat(show) + "□".repeat(Math.max(0, total - show));
};

const fail = (err: unknown) => toast.error(err instanceof Error ? err.message : "Request failed");

function notify(title: string, body: string) {
  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (Notification.permission !== "granted") return;
  try {
    new Notification(title, { body });
  } catch {
    return;
  }
}

function isTyping(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return !!target.closest(
    "input, textarea, select, button, a, [role=button], [role=radio], [role=combobox], [role=dialog], [contenteditable=true]",
  );
}

function ItemPicker({
  id,
  items,
  value,
  onChange,
  floorId,
}: {
  id: string;
  items: WorkSlim[];
  value: string;
  onChange: (v: string) => void;
  floorId: string | null;
}) {
  return (
    <RadioGroup
      value={value || NONE}
      onValueChange={(v) => onChange(v === NONE ? "" : v)}
      className="max-h-48 w-full min-w-0 grid-cols-[minmax(0,1fr)] gap-0 overflow-y-auto rounded-lg border border-input bg-card px-3"
    >
      <div className="flex items-center gap-3 border-b border-border py-2 last:border-b-0">
        <RadioGroupItem value={NONE} id={`${id}-none`} className={radio} />
        <Label htmlFor={`${id}-none`} className="text-sm font-normal">
          No item
        </Label>
      </div>
      {items.map((it) => (
        <div key={it.id} className="flex items-center gap-3 border-b border-border py-2 last:border-b-0">
          <RadioGroupItem value={it.id} id={`${id}-${it.id}`} className={radio} />
          <Label htmlFor={`${id}-${it.id}`} className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1 text-sm font-normal">
            <span className="label-caps text-foreground">{trackName(it.track)}</span>
            <span className="truncate font-medium">{it.title}</span>
            {it.minutes ? <span className="text-xs text-muted-foreground">{it.minutes} min</span> : null}
            {it.id === floorId && <Tag>Floor</Tag>}
          </Label>
        </div>
      ))}
    </RadioGroup>
  );
}

export function SessionTimer({ draft, setDraft, className }: { draft: Draft; setDraft: (d: Draft) => void; className?: string }) {
  const { timer, elapsed, remaining, overtime, pausedFor, pauseOver, isLoading } = useLiveTimer();
  const settings = useSettings();
  const topics = useTopics();
  const upNext = useUpNext();
  const action = useTimerAction();
  const motivation = useMotivationAction();
  const pathname = usePathname();
  const { chime, prime } = useChime();

  const [stopOpen, setStopOpen] = useState(false);
  const [reflection, setReflection] = useState("");
  const [planItem, setPlanItem] = useState("");
  const [planTime, setPlanTime] = useState("");
  const [suggested, setSuggested] = useState<Suggested | null>(null);

  const active = !!timer?.active;
  const phase = timer?.phase ?? "focus";
  const isBreak = active && phase === "break";
  const running = !!timer?.running;
  const plan = timer?.plan ?? 0;
  const item = useWorkItem(timer?.item ?? "");

  const focusMin = settings.data?.focus_min ?? 25;
  const minutesValue = draft.minutes ?? String(focusMin);
  const minutesNum = Number(minutesValue);
  const minutesOk = Number.isInteger(minutesNum) && minutesNum >= 5 && minutesNum <= 240;

  const items = useMemo(() => {
    const list = [...(upNext.data?.items ?? [])];
    const floor = upNext.data?.floor;
    if (floor && !list.some((i) => i.id === floor.id)) list.push(floor);
    return list;
  }, [upNext.data]);
  const floorId = upNext.data?.floor?.id ?? null;

  const titles = useMemo(() => {
    const out: Record<string, string> = {};
    for (const list of Object.values(topics.data?.tracks ?? {})) for (const t of list) out[t.topic] = t.title;
    return out;
  }, [topics.data]);
  const topicOptions = draft.track ? (topics.data?.tracks[draft.track] ?? []) : [];

  const isLong =
    timer?.long ??
    (isBreak && !!settings.data && settings.data.long_break_min !== settings.data.break_min && plan === settings.data.long_break_min * 60);
  const breakOver = isBreak && remaining <= 0;

  const outcome: Outcome = pauseOver
    ? "abandoned"
    : plan > 0 && elapsed >= plan
      ? elapsed > plan + 60
        ? "overtime"
        : "completed"
      : "abandoned";

  const status = !active
    ? "Not running"
    : isBreak
      ? breakOver
        ? "Break over"
        : isLong
          ? "Long break"
          : "Break"
      : !running
        ? "Paused"
        : overtime
          ? "Overtime"
          : "Focus";

  const clock = !active ? fmtCountdown(focusMin * 60) : remaining < 0 ? `+${fmtCountdown(-remaining)}` : fmtCountdown(remaining);
  const ringLabel = !active
    ? "No block running"
    : remaining < 0
      ? `${status}, ${clock}`
      : `${status}, ${clock} remaining`;

  const blocksDone = timer?.blocks_today ?? 0;
  const every = timer?.long_break_every ?? settings.data?.long_break_every ?? 4;

  const resetDraft = () => setDraft({ track: "", topic: "", note: "" });

  const startBlock = () => {
    if (!draft.track || !minutesOk) return;
    prime();
    if ("Notification" in window && Notification.permission === "default") void Notification.requestPermission();
    const track = draft.track;
    action.mutate(
      {
        action: "start",
        body: {
          track,
          topic: draft.topic || null,
          note: draft.note,
          item: draft.item || null,
          minutes: minutesNum,
        },
      },
      {
        onSuccess: () => {
          toast.success(`Block started: ${minutesNum} min of ${trackName(track)}`);
          setSuggested(null);
          resetDraft();
        },
        onError: fail,
      },
    );
  };

  const toggle = () => {
    if (!active || isBreak) return;
    action.mutate(
      { action: running ? "pause" : "resume" },
      { onSuccess: (t) => toast.success("active" in t && t.running ? "Resumed" : "Paused"), onError: fail },
    );
  };

  const startBreak = () =>
    action.mutate(
      { action: "break" },
      {
        onSuccess: (t) => {
          setSuggested(null);
          toast.success("long" in t && t.long ? "Long break started" : "Break started");
        },
        onError: fail,
      },
    );

  const endBreak = () =>
    action.mutate({ action: "stop" }, { onSuccess: () => toast.success("Break ended"), onError: fail });

  const stop = (discard: boolean) => {
    const planned = planItem;
    const time = planTime;
    action.mutate(
      { action: "stop", body: discard ? { discard: true } : { reflection: reflection.trim() } },
      {
        onSuccess: (data) => {
          setStopOpen(false);
          setReflection("");
          setPlanItem("");
          setPlanTime("");
          const session = "session" in data ? (data.session as Session | null) : null;
          const next = "next" in data ? (data.next as Suggested | null) : null;
          if (discard) toast.success("Block discarded");
          else if (session)
            toast.success(`Saved ${fmtDuration(session.seconds)} of ${trackName(session.track)}, ${session.outcome || "logged"}`);
          else toast("Block stopped; nothing to save");
          if (!discard && planned) {
            motivation.mutate(
              { action: "plan", body: { item: planned, time: time || undefined } },
              { onSuccess: () => toast.success("Planned for tomorrow"), onError: fail },
            );
          }
          setSuggested(next && !settings.data?.auto_break ? next : null);
          if (next && settings.data?.auto_break) startBreak();
        },
        onError: fail,
      },
    );
  };

  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  const onKey = (e: KeyboardEvent) => {
    if (e.repeat || e.altKey || e.ctrlKey || e.metaKey || stopOpen) return;
    if (document.querySelector("[role=dialog]")) return;
    if (isTyping(e.target)) return;
    if (e.key === " " || e.code === "Space") {
      if (isBreak || action.isPending) return;
      e.preventDefault();
      if (active) toggle();
      else startBlock();
    } else if (e.key === "Escape") {
      if (active && !isBreak) {
        e.preventDefault();
        setStopOpen(true);
      }
    }
  };

  useEffect(() => {
    keyRef.current = onKey;
  });

  useEffect(() => {
    if (pathname !== "/") return;
    const handler = (e: KeyboardEvent) => keyRef.current(e);
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [pathname]);

  const prevRemaining = useRef<number | null>(null);
  const prevKey = useRef<string | undefined>(undefined);
  useEffect(() => {
    const key = active ? `${timer?.started}:${phase}` : undefined;
    if (key !== prevKey.current) {
      prevKey.current = key;
      prevRemaining.current = active ? remaining : null;
      return;
    }
    if (!active) return;
    const prev = prevRemaining.current;
    prevRemaining.current = remaining;
    if (prev === null || prev <= 0 || remaining > 0) return;
    if (settings.data?.sound ?? true) chime();
    if (phase === "break") notify("Break over", "Back to the next block.");
    else notify("Block done", "Keep going or stop.");
  }, [active, remaining, phase, timer?.started, settings.data?.sound, chime]);

  const itemTitle = timer?.item ? (item.data?.title ?? timer.item) : null;

  return (
    <Section label="Focus" title={status} className={cn("col-span-12", className)}>
      <div className="grid grid-cols-12 gap-x-0 gap-y-6 md:gap-x-8">
        <div className="col-span-12 min-w-0 md:col-span-5">
          <div className="flex flex-col items-center gap-5 text-center">
            <FocusRing
              value={active && plan > 0 ? elapsed / plan : 0}
              label={ringLabel}
              muted={!active || (!running && !isBreak)}
              tone={overtime && !isBreak ? "cherry" : "ocean"}
              className="w-full max-w-[220px] shrink-0"
            >
              <div className="label-caps">{active ? status : "Idle"}</div>
              <div
                role="timer"
                aria-label={ringLabel}
                className={cn(
                  "mt-2 font-mono text-[2.75rem] leading-none tracking-[-0.04em] tabular-nums sm:text-5xl",
                  !active && "text-ash",
                  active && !running && !isBreak && "text-graphite",
                  active && overtime && !isBreak && "text-cherry",
                )}
              >
                {clock}
              </div>
              <div className="mt-2 font-mono text-xs text-muted-foreground">
                {active ? `of ${fmtCountdown(plan)}` : `${focusMin} min block`}
              </div>
            </FocusRing>

            <div className="flex w-full min-w-0 flex-col items-center gap-2">
              {active && timer ? (
                <>
                  <div className="flex flex-wrap items-baseline justify-center gap-x-3 text-lg font-semibold tracking-[-0.01em]">
                    <span className={cn("size-2 self-center rounded-full bg-ocean", running && "animate-pulse")} aria-hidden />
                    {isBreak ? (
                      status
                    ) : timer.item && itemTitle ? (
                      <Link href={itemHref(timer.item)} className="truncate hover:underline hover:underline-offset-4">
                        {itemTitle}
                      </Link>
                    ) : (
                      trackName(timer.track)
                    )}
                    {!isBreak && itemTitle && (
                      <span className="font-normal text-muted-foreground">{trackName(timer.track)}</span>
                    )}
                    {!isBreak && !itemTitle && timer.topic && (
                      <span className="font-normal text-muted-foreground">/ {titles[timer.topic] ?? timer.topic}</span>
                    )}
                  </div>
                  {timer.note && <p className="text-sm text-muted-foreground">{timer.note}</p>}
                  {!isBreak && !running && (
                    <p className="font-mono text-sm tabular-nums">
                      paused {mmss(pausedFor)}
                      {timer.pause_cap ? ` of ${mmss(timer.pause_cap)}` : ""}
                    </p>
                  )}
                  {pauseOver && <Notice>Paused past the cap. Stopping now records the block as abandoned.</Notice>}
                  {breakOver && <Notice>Break over. End it and start the next block.</Notice>}
                  <p className="font-mono text-xs text-muted-foreground">
                    <span aria-hidden>{blocksGlyphs(blocksDone, every)}</span>{" "}
                    {blocksDone} {blocksDone === 1 ? "block" : "blocks"} today, long break every {every}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {timer.started && `Started ${fmtDateTime(timer.started)}. `}
                    The server keeps time, so reloading is safe.
                  </p>
                </>
              ) : (
                <>
                  <p className="max-w-[48ch] text-sm text-muted-foreground">
                    {isLoading
                      ? "Checking the timer."
                      : "Pick a track and start a block. When the plan runs out the clock keeps counting; stop records the real minutes."}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    <kbd className="font-mono">Space</kbd> starts, pauses and resumes. <kbd className="font-mono">Esc</kbd> stops.
                  </p>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="col-span-12 min-w-0 md:col-span-7">
          {active ? (
            <div className="flex flex-col gap-3 rounded-xl border border-ocean-line bg-ocean-soft p-5">
              <div className="flex flex-wrap gap-2">
                {isBreak ? (
                  <Button type="button" className={primary} disabled={action.isPending} onClick={endBreak}>
                    End break
                  </Button>
                ) : (
                  <>
                    <Button
                      type="button"
                      variant={running ? "outline" : "default"}
                      className={running ? secondary : primary}
                      disabled={action.isPending}
                      onClick={toggle}
                    >
                      {running ? "Pause" : "Resume"}
                    </Button>
                    <Button type="button" className={primary} disabled={action.isPending} onClick={() => setStopOpen(true)}>
                      Stop
                    </Button>
                  </>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                {isBreak
                  ? "Breaks are not logged and never count toward the daily target."
                  : `Stop records the minutes to ${trackName(timer?.track)} with an outcome and a one-line reflection.`}
              </p>
            </div>
          ) : suggested ? (
            <div className="flex flex-col gap-3 rounded-xl border border-ocean-line bg-ocean-soft p-5">
              <div className="text-lg font-semibold tracking-[-0.01em]">
                {suggested.long ? "Long break" : "Break"}: {suggested.minutes} min
              </div>
              <p className="text-sm text-muted-foreground">
                {suggested.long ? `Every ${every} blocks earns a longer one.` : "A short pause before the next block."}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button type="button" className={primary} disabled={action.isPending} onClick={startBreak}>
                  Start break
                </Button>
                <Button type="button" variant="outline" className={secondary} onClick={() => setSuggested(null)}>
                  Skip
                </Button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                startBlock();
              }}
              className="grid grid-cols-1 gap-4 sm:grid-cols-2 [&>div]:min-w-0"
            >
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
                      <SelectItem key={t.id} value={t.id} className="">
                        {t.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="timer-minutes" className="label-caps">
                  Block length
                </Label>
                <div className="flex items-center gap-3">
                  <Input
                    id="timer-minutes"
                    type="number"
                    inputMode="numeric"
                    min={5}
                    max={240}
                    step={1}
                    value={minutesValue}
                    onChange={(e) => setDraft({ ...draft, minutes: e.target.value })}
                    aria-invalid={minutesOk ? undefined : true}
                    aria-describedby="timer-minutes-help"
                    className={cn(field, "w-28 text-right tabular-nums")}
                  />
                  <span id="timer-minutes-help" className="text-sm text-muted-foreground">
                    {minutesOk ? "min" : "5 to 240 min"}
                  </span>
                </div>
              </div>
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <div className="label-caps">
                  Item <span className="font-normal normal-case tracking-normal">(optional)</span>
                </div>
                {upNext.isLoading ? (
                  <p className="text-sm text-muted-foreground">Loading up next.</p>
                ) : items.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Nothing waiting in Up next.</p>
                ) : (
                  <ItemPicker
                    id="timer-item"
                    items={items}
                    floorId={floorId}
                    value={draft.item ?? ""}
                    onChange={(id) => {
                      const picked = items.find((i) => i.id === id);
                      setDraft({
                        ...draft,
                        item: id,
                        track: picked ? picked.track : draft.track,
                        topic: picked && picked.track !== draft.track ? "" : draft.topic,
                        minutes:
                          picked && picked.minutes >= 5 && picked.minutes <= 240 ? String(picked.minutes) : draft.minutes,
                      });
                    }}
                  />
                )}
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="timer-topic" className="label-caps">
                  Topic <span className="font-normal normal-case tracking-normal">(optional)</span>
                </Label>
                <Select
                  value={draft.topic || NONE}
                  onValueChange={(v) => setDraft({ ...draft, topic: v === NONE ? "" : v })}
                  disabled={!draft.track}
                >
                  <SelectTrigger id="timer-topic" className={trigger}>
                    <SelectValue placeholder="No specific topic" />
                  </SelectTrigger>
                  <SelectContent className={content}>
                    <SelectItem value={NONE} className="">
                      No specific topic
                    </SelectItem>
                    {topicOptions.map((t) => (
                      <SelectItem key={t.topic} value={t.topic} className="">
                        <span className="font-mono text-xs text-muted-foreground">{pad(t.order)}</span>
                        {t.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="timer-note" className="label-caps">
                  Note <span className="font-normal normal-case tracking-normal">(optional)</span>
                </Label>
                <Input
                  id="timer-note"
                  value={draft.note}
                  maxLength={200}
                  placeholder="What are you working on?"
                  onChange={(e) => setDraft({ ...draft, note: e.target.value })}
                  className={field}
                />
              </div>
              <div className="sm:col-span-2">
                <Button
                  id="timer-start"
                  type="submit"
                  className="h-12 w-full rounded-lg bg-ocean px-7 text-[0.9375rem] text-white transition-[background-color,transform] hover:bg-ocean-deep active:scale-[0.97] sm:w-auto"
                  disabled={!draft.track || !minutesOk || action.isPending}
                >
                  Start block
                </Button>
              </div>
            </form>
          )}
        </div>
      </div>

      <Dialog open={stopOpen} onOpenChange={setStopOpen}>
        <DialogContent className={dialogContent}>
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold tracking-[-0.01em]">Stop this block?</DialogTitle>
            <DialogDescription>
              {fmtDuration(elapsed)} of {trackName(timer?.track)} so far. Stop and save records it; Discard drops it.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-5">
            <KeyValue
              items={[
                ["Elapsed", `${fmtCountdown(elapsed)} of ${fmtCountdown(plan)}`],
                ["Paused", mmss((timer?.paused_total ?? 0) - (timer?.paused_for ?? 0) + pausedFor)],
                ["Outcome", OUTCOME_LABEL[outcome]],
              ]}
            />
            <p className="text-xs text-muted-foreground">
              {outcome === "completed"
                ? "Within a minute of the plan."
                : outcome === "overtime"
                  ? "Past the plan by more than a minute. The real minutes are saved."
                  : pauseOver
                    ? "Paused past the cap, so the block counts as abandoned."
                    : "Stopped before the plan ran out, so the block counts as abandoned."}
            </p>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="timer-reflection" className="label-caps">
                Reflection
              </Label>
              <Textarea
                id="timer-reflection"
                value={reflection}
                maxLength={500}
                placeholder="What was hard, what next time?"
                onChange={(e) => setReflection(e.target.value)}
                className="min-h-20 border-input bg-card shadow-none focus-visible:border-ocean"
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto]">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="timer-plan-item" className="label-caps">
                  Plan tomorrow <span className="font-normal normal-case tracking-normal">(optional)</span>
                </Label>
                <Select value={planItem || NONE} onValueChange={(v) => setPlanItem(v === NONE ? "" : v)}>
                  <SelectTrigger id="timer-plan-item" className={trigger}>
                    <SelectValue placeholder="No plan" />
                  </SelectTrigger>
                  <SelectContent className={content}>
                    <SelectItem value={NONE} className="">
                      No plan
                    </SelectItem>
                    {items.map((it) => (
                      <SelectItem key={it.id} value={it.id} className="">
                        <span className="font-mono text-xs text-muted-foreground">{trackName(it.track)}</span>
                        {it.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="timer-plan-time" className="label-caps">
                  Time
                </Label>
                <Input
                  id="timer-plan-time"
                  type="time"
                  value={planTime}
                  disabled={!planItem}
                  onChange={(e) => setPlanTime(e.target.value)}
                  className={cn(field, "w-32 tabular-nums")}
                />
              </div>
            </div>
          </div>
          <DialogFooter className={dialogFooter}>
            <DialogClose asChild>
              <Button type="button" variant="ghost" className={ghost}>
                Keep going
              </Button>
            </DialogClose>
            <Button type="button" variant="outline" className={secondary} disabled={action.isPending} onClick={() => stop(true)}>
              Discard
            </Button>
            <Button type="button" className={primary} disabled={action.isPending} onClick={() => stop(false)}>
              Stop and save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Section>
  );
}
