"use client";

import Link from "next/link";
import { ArrowUpRight, BookOpen, CircleCheck, Database, HardDrive, Hourglass, ListChecks, TriangleExclamationPoint } from "lucide-react";
import { ASH, INK, OCEAN, OCEAN_MID } from "@/components/charts/theme";
import { Legend } from "@/components/charts/tip";
import { CountUp, EASE, Panel, PanelHeader, Stagger, StaggerItem, motion } from "@/components/kit";
import { ErrorState, LoadingBlock, Notice, PageHeader, Tag } from "@/components/swiss";
import { useHealth } from "@/lib/queries";
import { TYPE_LABEL, trackHref, trackName } from "@/lib/format";
import type { Health, QuestionType } from "@/lib/types";
import { cn } from "@/lib/utils";

const TYPES: QuestionType[] = ["mcq", "short", "code", "explain"];
const TYPE_FILL: Record<QuestionType, string> = {
  mcq: OCEAN,
  short: OCEAN_MID,
  code: INK,
  explain: ASH,
};
const SHORT: Record<QuestionType, string> = { mcq: "MCQ", short: "Short", code: "Code", explain: "Written" };

type Warning = { file: string; message: string };

function normaliseWarnings(raw: unknown[]): Warning[] {
  return raw.map((w) =>
    typeof w === "string"
      ? { file: "", message: w }
      : { file: String((w as Warning).file ?? ""), message: String((w as Warning).message ?? "") },
  );
}

function MixBar({ types, total, className }: { types: Record<QuestionType, number>; total: number; className?: string }) {
  const label = total ? TYPES.map((t) => `${SHORT[t]} ${types[t] ?? 0}`).join(", ") : "No questions";
  return (
    <div role="img" aria-label={label} className={cn("flex h-2.5 w-full gap-0.5 overflow-hidden rounded-full", !total && "bg-mist", className)}>
      {total > 0 &&
        TYPES.map((t, i) =>
          types[t] ? (
            <motion.span
              key={t}
              title={`${TYPE_LABEL[t]}: ${types[t]}`}
              className="h-full min-w-0.5"
              style={{ background: TYPE_FILL[t] }}
              initial={{ width: 0 }}
              animate={{ width: `${(100 * types[t]) / total}%` }}
              transition={{ duration: 0.7, ease: EASE, delay: i * 0.05 }}
            />
          ) : null,
        )}
    </div>
  );
}

function Summary({
  label,
  icon,
  value,
  decimals,
  suffix,
  hint,
  tone = "neutral",
  children,
}: {
  label: string;
  icon: React.ReactNode;
  value: number;
  decimals?: number;
  suffix?: string;
  hint?: React.ReactNode;
  tone?: "neutral" | "cherry";
  children?: React.ReactNode;
}) {
  const alert = tone === "cherry";
  return (
    <Panel tone={tone} pad={false} className="col-span-6 flex flex-col gap-3 p-5 xl:col-span-3">
      <div className="flex items-center justify-between gap-3">
        <span className={cn("label-caps", alert && "text-cherry-deep")}>{label}</span>
        <span className={cn("grid size-7 shrink-0 place-items-center rounded-md", alert ? "bg-card text-cherry" : "bg-paper text-foreground")}>{icon}</span>
      </div>
      <div className="flex items-baseline gap-1">
        <CountUp value={value} decimals={decimals} className={cn("numeral text-4xl", alert && "text-cherry-deep")} />
        {suffix && <span className="text-sm font-medium text-muted-foreground">{suffix}</span>}
      </div>
      {children}
      {hint && <div className="text-xs text-muted-foreground">{hint}</div>}
    </Panel>
  );
}

function TrackCard({ t }: { t: Health["tracks"][number] }) {
  const empty = !t.topics;
  return (
    <motion.div whileHover={{ y: -3 }} transition={{ duration: 0.2, ease: EASE }} className="h-full">
      <Link
        href={trackHref(t.track)}
        aria-label={`${trackName(t.track)}: ${t.topics} topics, ${t.questions} questions`}
        className={cn(
          "group flex h-full min-w-0 flex-col gap-4 rounded-xl border p-4 transition-[border-color,box-shadow] duration-200 hover:border-ash hover:shadow-lift",
          empty ? "border-dashed border-ash bg-paper/60" : "border-border bg-card shadow-card",
        )}
      >
        <div className="flex items-center justify-between gap-3">
          <span className={cn("truncate text-sm font-semibold", empty && "text-graphite")}>{trackName(t.track)}</span>
          <ArrowUpRight className="size-4 shrink-0 text-steel transition-colors group-hover:text-ocean" />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div>
            <div className="label-caps text-[0.625rem]">Topics</div>
            <div className={cn("numeral mt-1.5 text-2xl", empty && "text-steel")}>{t.topics}</div>
          </div>
          <div>
            <div className="label-caps text-[0.625rem]">Questions</div>
            <div className={cn("numeral mt-1.5 text-2xl", empty && "text-steel")}>{t.questions}</div>
          </div>
          <div>
            <div className="label-caps text-[0.625rem]">Est. hours</div>
            <div className={cn("numeral mt-1.5 text-2xl", empty && "text-steel")}>{t.est_hours.toFixed(1)}</div>
          </div>
        </div>
        <div className="mt-auto">
          <MixBar types={t.types} total={t.questions} />
          {empty ? (
            <div className="mt-2 text-xs text-muted-foreground">No bank yet</div>
          ) : (
            <dl className="mt-2 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
              {TYPES.map((k) => (
                <div key={k} className="flex items-baseline gap-1">
                  <dt>{SHORT[k]}</dt>
                  <dd className="font-mono tabular-nums text-foreground">{t.types[k] ?? 0}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </Link>
    </motion.div>
  );
}

export function HealthView() {
  const health = useHealth();
  const header = (
    <PageHeader
      kicker="Health"
      title="Health"
      description="What the app found on disk: question banks per track, problems in them, and where your data lives."
      actions={health.data?.demo ? <Tag solid>Demo banks on</Tag> : undefined}
    />
  );

  if (health.isPending)
    return (
      <>
        {header}
        <LoadingBlock rows={6} />
      </>
    );
  if (health.isError)
    return (
      <>
        {header}
        <ErrorState error={health.error} retry={() => health.refetch()} />
      </>
    );

  const d = health.data;
  const warnings = normaliseWarnings(d.warnings as unknown[]);
  const byFile = new Map<string, string[]>();
  for (const w of warnings) byFile.set(w.file, [...(byFile.get(w.file) ?? []), w.message]);
  const topics = d.tracks.reduce((a, t) => a + t.topics, 0);
  const questions = d.tracks.reduce((a, t) => a + t.questions, 0);
  const estHours = d.tracks.reduce((a, t) => a + t.est_hours, 0);
  const withBanks = d.tracks.filter((t) => t.topics).length;
  const typeTotals = Object.fromEntries(TYPES.map((k) => [k, d.tracks.reduce((a, t) => a + (t.types[k] ?? 0), 0)])) as Record<QuestionType, number>;
  const paths = [
    ["Quiz banks", d.paths.banks],
    ["Sessions", d.paths.sessions],
    ["Attempts", d.paths.attempts],
  ] as const;

  return (
    <>
      {header}
      <Stagger className="grid grid-cols-12 gap-5">
        <Summary
          label="Topics"
          icon={<BookOpen className="size-4 text-ocean" />}
          value={topics}
          hint={`${withBanks} of ${d.tracks.length} tracks have banks`}
        />
        <Summary label="Questions" icon={<ListChecks className="size-4" />} value={questions}>
          <MixBar types={typeTotals} total={questions} />
        </Summary>
        <Summary label="Est. hours" icon={<Hourglass className="size-4" />} value={estHours} decimals={1} suffix="h" hint="Across all banks" />
        <Summary
          label="Bank warnings"
          icon={warnings.length ? <TriangleExclamationPoint className="size-4" /> : <CircleCheck className="size-4 text-ocean" />}
          value={warnings.length}
          tone={warnings.length ? "cherry" : "neutral"}
          hint={warnings.length ? `In ${byFile.size} ${byFile.size === 1 ? "file" : "files"}` : "All banks loaded cleanly"}
        />

        {d.demo && (
          <StaggerItem className="col-span-12">
            <Notice title="Demo banks are on">QUIZ_DEMO=1 is set: folders starting with an underscore are included.</Notice>
          </StaggerItem>
        )}

        <StaggerItem className="col-span-12 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 pt-1">
          <div className="flex items-baseline gap-3">
            <h2 className="label-caps text-foreground">Banks per track</h2>
            <span className="text-sm text-muted-foreground">Topics, questions and question-type mix</span>
          </div>
          <Legend label="Question types" items={TYPES.map((t) => ({ label: TYPE_LABEL[t], color: TYPE_FILL[t] }))} />
        </StaggerItem>

        {d.tracks.map((t) => (
          <StaggerItem key={t.track} className="col-span-12 min-w-0 sm:col-span-6 xl:col-span-3">
            <TrackCard t={t} />
          </StaggerItem>
        ))}

        <Panel className="col-span-12 xl:col-span-7">
          <PanelHeader
            label="Bank warnings"
            title={warnings.length ? `${warnings.length} found` : undefined}
            icon={<TriangleExclamationPoint className={cn("size-4", warnings.length > 0 && "text-cherry")} />}
          />
          {warnings.length ? (
            <ul className="flex flex-col gap-2">
              {[...byFile].map(([file, messages]) => (
                <li
                  key={file || "general"}
                  className="rounded-lg border border-cherry-line bg-cherry-soft px-4 py-3 transition-colors hover:border-cherry"
                >
                  <div className="break-all font-mono text-xs font-semibold text-cherry-deep">{file || "General"}</div>
                  <ul className="mt-1.5 grid gap-1 text-sm text-foreground/80">
                    {messages.map((m, i) => (
                      <li key={i} className="flex gap-2">
                        <span aria-hidden className="font-mono text-cherry-deep">×</span>
                        <span className="min-w-0 break-words">{m}</span>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          ) : (
            <div className="flex items-start gap-3 rounded-lg border border-ocean-line bg-ocean-soft px-4 py-3.5">
              <CircleCheck className="mt-0.5 size-5 shrink-0 text-ocean" />
              <div className="min-w-0 text-sm">
                <div className="font-semibold text-ocean-deep">All banks loaded</div>
                <p className="mt-1 text-foreground/75">
                  Banks that are missing, unreadable or break the schema are listed here. Run{" "}
                  <code className="rounded bg-card px-1 py-0.5 font-mono text-xs">python quiz/validate.py</code> for the full check, which also runs
                  every code solution.
                </p>
              </div>
            </div>
          )}
        </Panel>

        <Panel className="col-span-12 xl:col-span-5">
          <PanelHeader label="Data files" icon={<HardDrive className="size-4" />} />
          <dl className="flex flex-col gap-3">
            {paths.map(([k, v]) => (
              <div key={k} className="rounded-lg border border-border bg-paper px-3.5 py-3">
                <dt className="label-caps flex items-center gap-1.5 text-[0.625rem]">
                  <Database className="size-3" />
                  {k}
                </dt>
                <dd className="mt-1.5 break-all font-mono text-xs leading-relaxed text-foreground">{v}</dd>
              </div>
            ))}
          </dl>
        </Panel>
      </Stagger>
    </>
  );
}
