"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ErrorState, LoadingBlock, Notice, PageHeader, Section } from "@/components/swiss";
import { useSaveSettings, useSettings } from "@/lib/queries";
import { fmtMinutes } from "@/lib/format";
import type { Settings } from "@/lib/types";

type NumKey =
  | "weekday"
  | "weekend"
  | "focus"
  | "shortBreak"
  | "longBreak"
  | "every"
  | "pauseCap"
  | "weekDays"
  | "cooldown"
  | "first"
  | "later";
type BoolKey = "autoBreak" | "sound";
type Key = NumKey | BoolKey;
type Values = Record<NumKey, string> & Record<BoolKey, boolean>;
type Errors = Partial<Record<NumKey, string>>;

const input =
  "h-9 w-32 rounded-none border border-foreground bg-background px-3 text-right text-sm tabular-nums focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-foreground";

function wholeIn(raw: string, low: number, high: number) {
  const n = Number(raw);
  if (raw.trim() === "" || !Number.isInteger(n) || n < low || n > high) return `A whole number from ${low} to ${high}.`;
  return undefined;
}

function numberIn(raw: string, low: number, high: number) {
  const n = Number(raw);
  if (raw.trim() === "" || !Number.isFinite(n) || n < low || n > high) return `A number from ${low} to ${high}.`;
  return undefined;
}

function validate(v: Values): Errors {
  const e: Errors = {
    weekday: wholeIn(v.weekday, 1, 1440),
    weekend: wholeIn(v.weekend, 1, 1440),
    focus: wholeIn(v.focus, 5, 180),
    shortBreak: wholeIn(v.shortBreak, 1, 60),
    longBreak: wholeIn(v.longBreak, 1, 90),
    every: wholeIn(v.every, 1, 12),
    pauseCap: wholeIn(v.pauseCap, 0, 60),
    weekDays: wholeIn(v.weekDays, 1, 7),
    cooldown: numberIn(v.cooldown, 0, 720),
    first: wholeIn(v.first, 1, 3650),
    later: wholeIn(v.later, 1, 3650),
  };
  if (!e.first && !e.later && Number(v.first) >= Number(v.later)) e.later = "Must be longer than the first re-check.";
  return Object.fromEntries(Object.entries(e).filter(([, m]) => m)) as Errors;
}

function fromSettings(s: Settings): Values {
  return {
    weekday: String(s.target_weekday_min),
    weekend: String(s.target_weekend_min),
    focus: String(s.focus_min),
    shortBreak: String(s.break_min),
    longBreak: String(s.long_break_min),
    every: String(s.long_break_every),
    pauseCap: String(s.pause_cap_min),
    weekDays: String(s.week_days),
    cooldown: String(s.cooldown_hours),
    first: String(s.recheck_days[0] ?? 7),
    later: String(s.recheck_days[1] ?? s.recheck_days[0] ?? 30),
    autoBreak: s.auto_break,
    sound: s.sound,
  };
}

function changed(values: Values, initial: Values): Partial<Settings> {
  const out: Partial<Settings> = {};
  const num = (k: NumKey, field: keyof Settings) => {
    if (values[k] !== initial[k]) (out as Record<string, unknown>)[field] = Number(values[k]);
  };
  num("weekday", "target_weekday_min");
  num("weekend", "target_weekend_min");
  num("focus", "focus_min");
  num("shortBreak", "break_min");
  num("longBreak", "long_break_min");
  num("every", "long_break_every");
  num("pauseCap", "pause_cap_min");
  num("weekDays", "week_days");
  num("cooldown", "cooldown_hours");
  if (values.first !== initial.first || values.later !== initial.later)
    out.recheck_days = [Number(values.first), Number(values.later)];
  if (values.autoBreak !== initial.autoBreak) out.auto_break = values.autoBreak;
  if (values.sound !== initial.sound) out.sound = values.sound;
  return out;
}

function RowShell({ id, label, help, children }: { id: string; label: string; help: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-12 items-start gap-x-6 gap-y-3 border-b border-border py-6 first:pt-0">
      <div className="col-span-12 md:col-span-7">
        <label htmlFor={id} className="text-[0.9375rem] font-semibold">
          {label}
        </label>
        <p className="mt-1 max-w-[52ch] text-sm text-muted-foreground">{help}</p>
      </div>
      <div className="col-span-12 md:col-span-5">{children}</div>
    </div>
  );
}

function Row({
  id,
  label,
  help,
  unit,
  value,
  error,
  step = 1,
  min,
  max,
  onChange,
  preview,
}: {
  id: NumKey;
  label: string;
  help: string;
  unit: string;
  value: string;
  error?: string;
  step?: number;
  min: number;
  max: number;
  onChange: (v: string) => void;
  preview?: string;
}) {
  return (
    <RowShell id={id} label={label} help={help}>
      <div className="flex items-center gap-3 md:justify-end">
        <input
          id={id}
          type="number"
          inputMode={step < 1 ? "decimal" : "numeric"}
          min={min}
          max={max}
          step={step}
          className={input}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          required
        />
        <span className="w-14 text-sm text-muted-foreground">{unit}</span>
      </div>
      {error ? (
        <p id={`${id}-error`} className="mt-2 text-xs font-semibold md:text-right">
          × {error}
        </p>
      ) : (
        preview && <p className="mt-2 text-xs text-muted-foreground md:text-right">{preview}</p>
      )}
    </RowShell>
  );
}

function ToggleRow({
  id,
  label,
  help,
  value,
  onChange,
}: {
  id: BoolKey;
  label: string;
  help: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <RowShell id={id} label={label} help={help}>
      <div className="flex items-center gap-3 md:justify-end">
        <Checkbox
          id={id}
          checked={value}
          onCheckedChange={(v) => onChange(v === true)}
          className="size-5 rounded-none border-foreground shadow-none data-checked:border-foreground data-checked:bg-foreground"
        />
        <span className="w-14 text-sm text-muted-foreground">{value ? "On" : "Off"}</span>
      </div>
    </RowShell>
  );
}

function SettingsForm({ settings }: { settings: Settings }) {
  const save = useSaveSettings();
  const initial = fromSettings(settings);
  const [values, setValues] = useState<Values>(initial);
  const [errors, setErrors] = useState<Errors>({});
  const diff = changed(values, initial);
  const dirty = Object.keys(diff).length > 0;

  const set = (k: NumKey) => (v: string) => {
    setValues((prev) => ({ ...prev, [k]: v }));
    if (errors[k]) setErrors((prev) => ({ ...prev, [k]: undefined }));
  };
  const setBool = (k: BoolKey) => (v: boolean) => setValues((prev) => ({ ...prev, [k]: v }));

  function submit(ev: React.FormEvent) {
    ev.preventDefault();
    const e = validate(values);
    setErrors(e);
    if (Object.keys(e).length || !dirty) return;
    save.mutate(diff, {
      onSuccess: () => toast.success("Settings saved"),
      onError: (err) => toast.error(err instanceof Error ? err.message : "Request failed"),
    });
  }

  const asMinutes = (raw: string) => (Number(raw) > 0 ? fmtMinutes(Number(raw)) : undefined);
  const touchedCount = (Object.keys(values) as Key[]).filter((k) => values[k] !== initial[k]).length;

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-16">
      <Section label="Daily targets" title="Used by the Today page, the 14-day chart and the heatmaps">
        <Row
          id="weekday"
          label="Weekday target"
          help="Minutes you aim to study Monday to Friday. A day counts as met once you reach it."
          unit="min"
          min={1}
          max={1440}
          value={values.weekday}
          error={errors.weekday}
          onChange={set("weekday")}
          preview={asMinutes(values.weekday)}
        />
        <Row
          id="weekend"
          label="Weekend target"
          help="Minutes you aim to study on Saturday and Sunday."
          unit="min"
          min={1}
          max={1440}
          value={values.weekend}
          error={errors.weekend}
          onChange={set("weekend")}
          preview={asMinutes(values.weekend)}
        />
      </Section>

      <Section label="Focus" title="Block length, breaks and the pause cap">
        <Row
          id="focus"
          label="Block"
          help="Default length of a focus block. Each block can still be set to another length when it starts."
          unit="min"
          min={5}
          max={180}
          value={values.focus}
          error={errors.focus}
          onChange={set("focus")}
          preview={asMinutes(values.focus)}
        />
        <Row
          id="shortBreak"
          label="Short break"
          help="Suggested after a completed or overtime block."
          unit="min"
          min={1}
          max={60}
          value={values.shortBreak}
          error={errors.shortBreak}
          onChange={set("shortBreak")}
        />
        <Row
          id="longBreak"
          label="Long break"
          help="Suggested instead of the short one after every N completed blocks in a day."
          unit="min"
          min={1}
          max={90}
          value={values.longBreak}
          error={errors.longBreak}
          onChange={set("longBreak")}
        />
        <Row
          id="every"
          label="Long break every"
          help="Completed blocks between long breaks. The rail shows progress as filled squares."
          unit="blocks"
          min={1}
          max={12}
          value={values.every}
          error={errors.every}
          onChange={set("every")}
        />
        <Row
          id="pauseCap"
          label="Pause cap"
          help="A block paused longer than this is recorded as abandoned when stopped. 0 turns the cap off."
          unit="min"
          min={0}
          max={60}
          value={values.pauseCap}
          error={errors.pauseCap}
          onChange={set("pauseCap")}
          preview={Number(values.pauseCap) === 0 ? "No cap" : undefined}
        />
        <ToggleRow
          id="autoBreak"
          label="Auto-start break"
          help="Start the suggested break as soon as a block is saved, without asking."
          value={values.autoBreak}
          onChange={setBool("autoBreak")}
        />
        <ToggleRow
          id="sound"
          label="Sound"
          help="Two short tones when a block or a break reaches its plan."
          value={values.sound}
          onChange={setBool("sound")}
        />
      </Section>

      <Section label="Streak" title="How many active days keep a week">
        <Row
          id="weekDays"
          label="Active days per week"
          help="A week keeps the streak with this many active days; the rest are free rest days. A day is active with a minute logged, a finished quiz or a Done."
          unit="days"
          min={1}
          max={7}
          value={values.weekDays}
          error={errors.weekDays}
          onChange={set("weekDays")}
          preview={wholeIn(values.weekDays, 1, 7) ? undefined : `${7 - Number(values.weekDays)} rest ${7 - Number(values.weekDays) === 1 ? "day" : "days"}`}
        />
      </Section>

      <Section label="Quizzes" title="Lock-out and spaced re-checks">
        <Row
          id="cooldown"
          label="Cooldown after a failed attempt"
          help="Hours a topic stays locked after any attempt that did not pass (fail, violation, timeout or abandoned) before you can retake it. 0 turns the lock off."
          unit="hours"
          step={0.5}
          min={0}
          max={720}
          value={values.cooldown}
          error={errors.cooldown}
          onChange={set("cooldown")}
        />
        <Row
          id="first"
          label="First re-check after a pass"
          help="Days after passing before the topic comes back as re-check due."
          unit="days"
          min={1}
          max={3650}
          value={values.first}
          error={errors.first}
          onChange={set("first")}
        />
        <Row
          id="later"
          label="Later re-checks"
          help="Days between each re-check after the first one. Must be longer than the first."
          unit="days"
          min={1}
          max={3650}
          value={values.later}
          error={errors.later}
          onChange={set("later")}
        />
      </Section>

      <div className="flex flex-col gap-4 border-t border-foreground pt-6">
        {save.isError && (
          <Notice tone="strong" title="Not saved">
            {save.error.message}
          </Notice>
        )}
        <div className="flex items-center gap-3">
          <Button type="submit" className="h-9 rounded-none px-4" disabled={save.isPending || !dirty}>
            {save.isPending ? "Saving…" : "Save settings"}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-9 rounded-none border-foreground px-4"
            disabled={!dirty || save.isPending}
            onClick={() => {
              setValues(initial);
              setErrors({});
              save.reset();
            }}
          >
            Reset
          </Button>
          <span className="text-xs text-muted-foreground" aria-live="polite">
            {dirty ? `${touchedCount} unsaved ${touchedCount === 1 ? "change" : "changes"}` : "Stored in dashboard/data/settings.json"}
          </span>
        </div>
      </div>
    </form>
  );
}

export function SettingsView() {
  const settings = useSettings();
  return (
    <>
      <PageHeader
        index={6}
        kicker="Settings"
        title="Settings"
        description="Daily targets, focus blocks and breaks, the weekly streak rule, and when a quiz can be retaken or comes back for review."
      />
      {settings.isPending ? (
        <LoadingBlock rows={5} />
      ) : settings.isError ? (
        <ErrorState error={settings.error} retry={() => settings.refetch()} />
      ) : (
        <SettingsForm key={JSON.stringify(settings.data)} settings={settings.data} />
      )}
    </>
  );
}
