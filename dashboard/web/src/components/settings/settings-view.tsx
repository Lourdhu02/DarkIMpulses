"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ErrorState, LoadingBlock, Notice, PageHeader, Section } from "@/components/swiss";
import { useSaveSettings, useSettings } from "@/lib/queries";
import { fmtMinutes } from "@/lib/format";
import type { Settings } from "@/lib/types";

type Key = "weekday" | "weekend" | "cooldown" | "first" | "later";
type Values = Record<Key, string>;
type Errors = Partial<Record<Key, string>>;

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
    cooldown: numberIn(v.cooldown, 0, 720),
    first: wholeIn(v.first, 1, 3650),
    later: wholeIn(v.later, 1, 3650),
  };
  if (!e.first && !e.later && Number(v.first) >= Number(v.later)) e.later = "Must be longer than the first re-check.";
  return Object.fromEntries(Object.entries(e).filter(([, m]) => m)) as Errors;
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
  id: Key;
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
    <div className="grid grid-cols-12 items-start gap-x-6 gap-y-3 border-b border-border py-6 first:pt-0">
      <div className="col-span-12 md:col-span-7">
        <label htmlFor={id} className="text-[0.9375rem] font-semibold">
          {label}
        </label>
        <p className="mt-1 max-w-[52ch] text-sm text-muted-foreground">{help}</p>
      </div>
      <div className="col-span-12 md:col-span-5">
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
      </div>
    </div>
  );
}

function SettingsForm({ settings }: { settings: Settings }) {
  const save = useSaveSettings();
  const initial: Values = {
    weekday: String(settings.target_weekday_min),
    weekend: String(settings.target_weekend_min),
    cooldown: String(settings.cooldown_hours),
    first: String(settings.recheck_days[0] ?? 7),
    later: String(settings.recheck_days[1] ?? settings.recheck_days[0] ?? 30),
  };
  const [values, setValues] = useState<Values>(initial);
  const [errors, setErrors] = useState<Errors>({});
  const dirty = (Object.keys(values) as Key[]).some((k) => values[k] !== initial[k]);

  const set = (k: Key) => (v: string) => {
    setValues((prev) => ({ ...prev, [k]: v }));
    if (errors[k]) setErrors((prev) => ({ ...prev, [k]: undefined }));
  };

  function submit(ev: React.FormEvent) {
    ev.preventDefault();
    const e = validate(values);
    setErrors(e);
    if (Object.keys(e).length) return;
    save.mutate(
      {
        target_weekday_min: Number(values.weekday),
        target_weekend_min: Number(values.weekend),
        cooldown_hours: Number(values.cooldown),
        recheck_days: [Number(values.first), Number(values.later)],
      },
      { onSuccess: () => toast.success("Settings saved") },
    );
  }

  const asMinutes = (raw: string) => (Number(raw) > 0 ? fmtMinutes(Number(raw)) : undefined);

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
            {dirty ? "Unsaved changes" : "Stored in dashboard/data/settings.json"}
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
        description="Daily targets and the rules that decide when a quiz can be retaken or comes back for review."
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
