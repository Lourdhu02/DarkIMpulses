"use client";

import { useState } from "react";
import { Flame, GraduationCap, RotateCcw, Save, Target, Timer } from "lucide-react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { AnimatePresence, EASE, Panel, PanelHeader, Stagger, buttonClass, motion } from "@/components/kit";
import { ErrorState, LoadingBlock, Notice, PageHeader } from "@/components/swiss";
import { useSaveSettings, useSettings } from "@/lib/queries";
import { fmtMinutes } from "@/lib/format";
import type { Settings } from "@/lib/types";
import { cn } from "@/lib/utils";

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
  "h-9 w-20 rounded-lg border border-input bg-card px-2.5 text-right font-mono text-sm tabular-nums transition-colors hover:border-ash focus-visible:border-ocean focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ocean aria-invalid:border-cherry";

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

function Group({
  label,
  title,
  icon,
  className,
  children,
}: {
  label: string;
  title: string;
  icon: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Panel className={className}>
      <PanelHeader label={label} title={title} icon={icon} />
      <div>{children}</div>
    </Panel>
  );
}

function RowShell({
  id,
  label,
  help,
  error,
  children,
}: {
  id: string;
  label: string;
  help: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-border py-3.5 first:pt-0 last:border-b-0 last:pb-0">
      <div className="min-w-0">
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        <p className="mt-0.5 text-xs leading-snug text-muted-foreground">{help}</p>
        {error && (
          <p id={`${id}-error`} className="mt-1 text-xs font-medium text-cherry-deep">
            × {error}
          </p>
        )}
      </div>
      <div className="shrink-0">{children}</div>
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
    <RowShell id={id} label={label} help={help} error={error}>
      <div className="flex items-center gap-2">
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
        <span className="w-10 text-xs text-muted-foreground">{unit}</span>
      </div>
      {!error && preview && <p className="mt-1 pr-12 text-right font-mono text-[0.6875rem] text-ocean-deep">{preview}</p>}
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
      <div className="flex h-9 items-center gap-2">
        <Switch id={id} checked={value} onCheckedChange={onChange} className="data-checked:bg-ocean data-unchecked:bg-ash" />
        <span className={cn("w-10 text-xs font-medium", value ? "text-ocean-deep" : "text-muted-foreground")}>{value ? "On" : "Off"}</span>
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
  const errorCount = Object.values(errors).filter(Boolean).length;

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      <Stagger className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <Group label="Daily targets" title="Today, the 14-day chart, heatmaps" icon={<Target className="size-4 text-ocean" />}>
          <Row
            id="weekday"
            label="Weekday target"
            help="Minutes to study Monday to Friday. A day is met once you reach it."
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
            help="Minutes to study on Saturday and Sunday."
            unit="min"
            min={1}
            max={1440}
            value={values.weekend}
            error={errors.weekend}
            onChange={set("weekend")}
            preview={asMinutes(values.weekend)}
          />
        </Group>

        <Group className="xl:row-span-3" label="Focus" title="Blocks, breaks, pause cap" icon={<Timer className="size-4" />}>
          <Row
            id="focus"
            label="Block"
            help="Default focus block length. Each block can still be changed when it starts."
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
            help="Completed blocks between long breaks."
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
            help="A block paused longer than this is saved as abandoned. 0 turns the cap off."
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
        </Group>

        <Group label="Streak" title="Active days that keep a week" icon={<Flame className="size-4 text-cherry" />}>
          <Row
            id="weekDays"
            label="Active days per week"
            help="Active days needed to keep the streak; the rest are rest days. A day is active with a minute logged, a finished quiz or a Done."
            unit="days"
            min={1}
            max={7}
            value={values.weekDays}
            error={errors.weekDays}
            onChange={set("weekDays")}
            preview={wholeIn(values.weekDays, 1, 7) ? undefined : `${7 - Number(values.weekDays)} rest ${7 - Number(values.weekDays) === 1 ? "day" : "days"}`}
          />
        </Group>

        <Group label="Quiz" title="Lock-out and spaced re-checks" icon={<GraduationCap className="size-4" />}>
          <Row
            id="cooldown"
            label="Cooldown after a failed attempt"
            help="Hours a topic stays locked after any attempt that did not pass. 0 turns the lock off."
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
            help="Days between re-checks after the first. Must be longer than the first."
            unit="days"
            min={1}
            max={3650}
            value={values.later}
            error={errors.later}
            onChange={set("later")}
          />
        </Group>
      </Stagger>

      <p className="text-xs text-muted-foreground">Stored in dashboard/data/settings.json</p>

      <AnimatePresence>
        {(dirty || save.isPending) && (
          <motion.div
            key="save-bar"
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 28 }}
            transition={{ duration: 0.3, ease: EASE }}
            className="sticky bottom-4 z-20 flex flex-col gap-3 rounded-xl border border-border bg-card p-3 shadow-pop sm:pl-5"
          >
            {save.isError && (
              <Notice tone="strong" title="Not saved">
                {save.error.message}
              </Notice>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="flex min-w-0 items-center gap-2.5 text-sm" aria-live="polite">
                <span aria-hidden className={cn("size-2 shrink-0 rounded-full", errorCount ? "bg-cherry" : "bg-ocean")} />
                <span className="font-medium">
                  {touchedCount} unsaved {touchedCount === 1 ? "change" : "changes"}
                </span>
                {errorCount > 0 && (
                  <span className="text-xs font-medium text-cherry-deep">
                    × {errorCount} {errorCount === 1 ? "field needs" : "fields need"} fixing
                  </span>
                )}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className={buttonClass("outline", "md", "h-9")}
                  disabled={!dirty || save.isPending}
                  onClick={() => {
                    setValues(initial);
                    setErrors({});
                    save.reset();
                  }}
                >
                  <RotateCcw className="size-4" />
                  Reset
                </button>
                <button type="submit" className={buttonClass("solid", "md", "h-9")} disabled={save.isPending || !dirty}>
                  <Save className="size-4" />
                  {save.isPending ? "Saving…" : "Save settings"}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </form>
  );
}

export function SettingsView() {
  const settings = useSettings();
  return (
    <>
      <PageHeader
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
