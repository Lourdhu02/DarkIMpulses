"use client";

import { useState } from "react";
import { format, isValid, parseISO } from "date-fns";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { buttonClass } from "@/components/kit";
import { Notice } from "@/components/swiss";
import { useSaveSession, useTopics } from "@/lib/queries";
import { TRACKS, fmtDateTime } from "@/lib/format";
import type { Session, TrackId } from "@/lib/types";
import { Field, NativeSelect, dialogClass, fieldClass } from "./controls";
import { cn } from "@/lib/utils";

type Errors = Partial<Record<"track" | "start" | "minutes" | "note", string>>;

function SessionForm({ session, defaultTrack, onDone }: { session: Session | null; defaultTrack?: TrackId; onDone: () => void }) {
  const topics = useTopics();
  const save = useSaveSession();
  const [track, setTrack] = useState<string>(session?.track ?? defaultTrack ?? "");
  const [topic, setTopic] = useState<string>(session?.topic ?? "");
  const [start, setStart] = useState<string>(session ? session.start.slice(0, 16) : format(new Date(), "yyyy-MM-dd'T'HH:mm"));
  const [minutes, setMinutes] = useState<string>(session ? String(Math.max(1, Math.round(session.seconds / 60))) : "");
  const [note, setNote] = useState<string>(session?.note ?? "");
  const [errors, setErrors] = useState<Errors>({});

  const options = (track && topics.data?.tracks[track as TrackId]) || [];
  const orphan = topic && !options.some((t) => t.topic === topic) ? topic : null;

  function validate(): Errors {
    const e: Errors = {};
    if (!TRACKS.some((t) => t.id === track)) e.track = "Choose a track.";
    if (!start || !isValid(parseISO(start))) e.start = "Enter a valid date and time.";
    const m = Number(minutes);
    if (minutes.trim() === "" || !Number.isFinite(m) || m < 1 || m > 1440) e.minutes = "Between 1 and 1440 minutes.";
    if (note.length > 500) e.note = "At most 500 characters.";
    return e;
  }

  function submit(ev: React.FormEvent) {
    ev.preventDefault();
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) return;
    save.mutate(
      {
        id: session?.id,
        body: { track, topic: topic || null, start: `${start}:00`, minutes: Number(minutes), note: note.trim() },
      },
      {
        onSuccess: () => {
          toast.success(session ? "Session updated" : "Session added");
          onDone();
        },
      },
    );
  }

  const invalid = (k: keyof Errors) => (errors[k] ? { "aria-invalid": true, "aria-describedby": `s-${k}-error` } : {});

  return (
    <form onSubmit={submit} noValidate className="grid grid-cols-2 gap-x-4 gap-y-4">
      <Field id="s-track" label="Track" error={errors.track} className="col-span-2 sm:col-span-1">
        <NativeSelect
          id="s-track"
          value={track}
          onChange={(e) => {
            setTrack(e.target.value);
            setTopic("");
          }}
          {...invalid("track")}
        >
          <option value="">Choose a track</option>
          {TRACKS.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field id="s-topic" label="Topic (optional)" className="col-span-2 sm:col-span-1">
        <NativeSelect id="s-topic" value={topic} onChange={(e) => setTopic(e.target.value)} disabled={!track}>
          <option value="">No specific topic</option>
          {options.map((t) => (
            <option key={t.topic} value={t.topic}>
              {t.title}
            </option>
          ))}
          {orphan && <option value={orphan}>{orphan}</option>}
        </NativeSelect>
      </Field>
      <Field id="s-start" label="Start" error={errors.start} className="col-span-2 sm:col-span-1">
        <input
          id="s-start"
          type="datetime-local"
          className={fieldClass}
          value={start}
          onChange={(e) => setStart(e.target.value)}
          required
          {...invalid("start")}
        />
      </Field>
      <Field id="s-minutes" label="Minutes" error={errors.minutes} className="col-span-2 sm:col-span-1">
        <input
          id="s-minutes"
          type="number"
          inputMode="numeric"
          min={1}
          max={1440}
          step={1}
          placeholder="45"
          className={cn(fieldClass, "font-mono tabular-nums")}
          value={minutes}
          onChange={(e) => setMinutes(e.target.value)}
          required
          {...invalid("minutes")}
        />
      </Field>
      <Field id="s-note" label="Note (optional)" error={errors.note} className="col-span-2">
        <input
          id="s-note"
          type="text"
          maxLength={500}
          className={fieldClass}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          {...invalid("note")}
        />
      </Field>
      {save.isError && (
        <Notice tone="strong" title="Not saved" className="col-span-2">
          {save.error.message}
        </Notice>
      )}
      <div className="col-span-2 flex justify-end gap-2 pt-1">
        <button type="button" className={buttonClass("outline", "md", "h-9")} onClick={onDone}>
          Cancel
        </button>
        <button type="submit" className={buttonClass("solid", "md", "h-9")} disabled={save.isPending}>
          {save.isPending ? "Saving…" : session ? "Save changes" : "Add session"}
        </button>
      </div>
    </form>
  );
}

export function SessionDialog({
  open,
  onOpenChange,
  session,
  defaultTrack,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  session: Session | null;
  defaultTrack?: TrackId;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={cn(dialogClass, "sm:max-w-lg")}>
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold tracking-tight">{session ? "Edit session" : "Add a session"}</DialogTitle>
          <DialogDescription>
            {session ? `Logged ${fmtDateTime(session.start)}.` : "Record study time you did away from the timer."}
          </DialogDescription>
        </DialogHeader>
        {open && <SessionForm key={session?.id ?? "new"} session={session} defaultTrack={defaultTrack} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}
