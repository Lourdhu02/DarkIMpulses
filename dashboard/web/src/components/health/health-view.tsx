"use client";

import Link from "next/link";
import { EmptyState, ErrorState, LoadingBlock, PageHeader, Section, Stat, Tag } from "@/components/swiss";
import { useHealth } from "@/lib/queries";
import { TYPE_LABEL, trackHref, trackName } from "@/lib/format";
import type { Health, QuestionType } from "@/lib/types";

const TYPES: QuestionType[] = ["mcq", "short", "code", "explain"];
const TYPE_FILL: Record<QuestionType, string> = {
  mcq: "#0a0a0a",
  short: "#4a4a4a",
  code: "#8a8a8a",
  explain: "#bdbdbd",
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

const th = "label-caps h-9 border-b border-foreground px-2 text-left align-bottom font-semibold first:pl-0";
const td = "border-b border-border px-2 py-2.5 align-middle first:pl-0";
const num = "text-right tabular-nums";

function MixBar({ types, total }: { types: Record<QuestionType, number>; total: number }) {
  if (!total) return <div className="h-2 w-full bg-[var(--paper)]" aria-hidden />;
  return (
    <div className="flex h-2 w-full" aria-hidden>
      {TYPES.map((t) =>
        types[t] ? <span key={t} style={{ width: `${(100 * types[t]) / total}%`, background: TYPE_FILL[t] }} /> : null,
      )}
    </div>
  );
}

function BankTable({ tracks }: { tracks: Health["tracks"] }) {
  const sum = (f: (t: Health["tracks"][number]) => number) => tracks.reduce((a, t) => a + f(t), 0);
  const totals = {
    topics: sum((t) => t.topics),
    questions: sum((t) => t.questions),
    est: sum((t) => t.est_hours),
    types: Object.fromEntries(TYPES.map((k) => [k, sum((t) => t.types[k] ?? 0)])) as Record<QuestionType, number>,
  };
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[52rem] text-sm">
        <thead>
          <tr>
            <th scope="col" className={th}>Track</th>
            <th scope="col" className={`${th} ${num}`}>Topics</th>
            <th scope="col" className={`${th} ${num}`}>Questions</th>
            {TYPES.map((t) => (
              <th key={t} scope="col" className={`${th} ${num}`} title={TYPE_LABEL[t]}>
                {SHORT[t]}
              </th>
            ))}
            <th scope="col" className={`${th} w-40`}>Mix</th>
            <th scope="col" className={`${th} ${num}`}>Est. hours</th>
          </tr>
        </thead>
        <tbody>
          {tracks.map((t) => (
            <tr key={t.track} className={t.topics ? undefined : "text-muted-foreground"}>
              <td className={td}>
                <Link href={trackHref(t.track)} className="font-medium underline-offset-4 hover:underline">
                  {trackName(t.track)}
                </Link>
              </td>
              <td className={`${td} ${num}`}>{t.topics}</td>
              <td className={`${td} ${num}`}>{t.questions}</td>
              {TYPES.map((k) => (
                <td key={k} className={`${td} ${num} text-muted-foreground`}>
                  {t.types[k] ?? 0}
                </td>
              ))}
              <td className={td}>
                <MixBar types={t.types} total={t.questions} />
              </td>
              <td className={`${td} ${num}`}>{t.est_hours.toFixed(1)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="font-semibold">
            <th scope="row" className={`${td} border-t border-t-foreground text-left`}>Total</th>
            <td className={`${td} ${num} border-t border-t-foreground`}>{totals.topics}</td>
            <td className={`${td} ${num} border-t border-t-foreground`}>{totals.questions}</td>
            {TYPES.map((k) => (
              <td key={k} className={`${td} ${num} border-t border-t-foreground`}>
                {totals.types[k]}
              </td>
            ))}
            <td className={`${td} border-t border-t-foreground`}>
              <MixBar types={totals.types} total={totals.questions} />
            </td>
            <td className={`${td} ${num} border-t border-t-foreground`}>{totals.est.toFixed(1)}</td>
          </tr>
        </tfoot>
      </table>
      <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground">
        {TYPES.map((t) => (
          <li key={t} className="flex items-center gap-1.5">
            <span aria-hidden className="inline-block h-2.5 w-2.5" style={{ background: TYPE_FILL[t] }} />
            {TYPE_LABEL[t]}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function HealthView() {
  const health = useHealth();
  const header = (
    <PageHeader
      index={5}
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
  const withBanks = d.tracks.filter((t) => t.topics).length;

  return (
    <>
      {header}
      <div className="flex flex-col gap-16">
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-3">
          <Stat label="Topics" value={topics} hint={`${withBanks} of ${d.tracks.length} tracks have banks`} />
          <Stat label="Questions" value={questions} />
          <Stat
            label="Bank warnings"
            value={warnings.length}
            hint={warnings.length ? `In ${byFile.size} ${byFile.size === 1 ? "file" : "files"}` : "All banks loaded cleanly"}
          />
        </div>

        {d.demo && (
          <p className="max-w-[70ch] border-l-2 border-foreground pl-4 text-sm">
            <Tag solid className="mr-2">Demo</Tag>
            Demo banks are on (QUIZ_DEMO=1): folders starting with an underscore are included.
          </p>
        )}

        <Section label="Banks per track" title="Topics, questions and question-type mix">
          <BankTable tracks={d.tracks} />
        </Section>

        <Section label="Bank warnings" title={warnings.length ? `${warnings.length} found` : undefined}>
          {warnings.length ? (
            <ul className="border-t border-border">
              {[...byFile].map(([file, messages]) => (
                <li key={file || "general"} className="grid grid-cols-12 gap-x-6 gap-y-2 border-b border-border py-4">
                  <div className="col-span-12 font-mono text-xs font-semibold break-all md:col-span-4">{file || "General"}</div>
                  <ul className="col-span-12 grid gap-1.5 text-sm md:col-span-8">
                    {messages.map((m, i) => (
                      <li key={i} className="flex gap-2">
                        <span aria-hidden className="font-mono">×</span>
                        <span>{m}</span>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No warnings">
              Banks that are missing, unreadable or break the schema are listed here. Run python quiz/validate.py for the full
              check, which also runs every code solution.
            </EmptyState>
          )}
        </Section>

        <Section label="Data files">
          <dl className="grid grid-cols-1 gap-y-3 text-sm md:grid-cols-[10rem_1fr] md:gap-x-6">
            {(
              [
                ["Quiz banks", d.paths.banks],
                ["Sessions", d.paths.sessions],
                ["Attempts", d.paths.attempts],
              ] as const
            ).map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="label-caps md:pt-0.5">{k}</dt>
                <dd className="mb-2 font-mono text-xs break-all md:mb-0">{v}</dd>
              </div>
            ))}
          </dl>
        </Section>
      </div>
    </>
  );
}
