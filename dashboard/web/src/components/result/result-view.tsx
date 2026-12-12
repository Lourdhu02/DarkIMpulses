"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Bar, BarChart, CartesianGrid, Cell, XAxis, YAxis } from "recharts";
import { EmptyState, ErrorState, LoadingBlock, Notice, PageHeader, Section, Stat, Tag } from "@/components/swiss";
import { Markdown } from "@/components/swiss/markdown";
import { Button } from "@/components/ui/button";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { ASH, INK, STEEL, axis, grid } from "@/components/charts/theme";
import {
  LEVEL_LABEL,
  STATUS_LABEL,
  TYPE_LABEL,
  fmtDate,
  fmtDateTime,
  fmtDuration,
  fmtTime,
  pad,
  quizHref,
  trackHref,
  trackName,
} from "@/lib/format";
import { useAttempt } from "@/lib/queries";
import type { AttemptResult, PerQuestion, ResultQuestion } from "@/lib/types";
import { cn } from "@/lib/utils";

const btn = "h-9 rounded-none px-4";

const fmtScore = (score: number | null | undefined) =>
  score === null || score === undefined ? "–" : `${Math.round(score * 10) / 10}`;

function verdict(correct: number) {
  if (correct >= 1) return { glyph: "■", text: "Correct" };
  if (correct > 0) return { glyph: "◩", text: `Partly (${Math.round(correct * 100)}%)` };
  return { glyph: "×", text: "Wrong" };
}

export function ResultView() {
  const id = useSearchParams().get("id") ?? "";
  const query = useAttempt(id);

  if (!id) {
    return (
      <div>
        <PageHeader index={4} back={{ href: "/history/", label: "History" }} title="Result" />
        <EmptyState title="No attempt chosen">Open a result from the history page.</EmptyState>
      </div>
    );
  }
  if (query.isPending) return <LoadingBlock rows={6} />;
  if (query.error) {
    return (
      <div>
        <PageHeader index={4} back={{ href: "/history/", label: "History" }} title="Result" />
        <ErrorState error={query.error} retry={() => void query.refetch()} />
      </div>
    );
  }
  return <Result data={query.data} />;
}

function Result({ data }: { data: AttemptResult }) {
  const a = data.attempt;
  const st = data.state;
  const per = a.per_question ?? [];
  const perById = Object.fromEntries(per.map((p) => [p.id, p]));
  const canRetry = !!st && !st.locked_until && !!a.topic && !a.passed;

  const notes: React.ReactNode[] = [];
  if (a.status === "violation") {
    notes.push(
      <Notice key="v" tone="strong" title="Violation">
        {a.violation}. The attempt ended immediately and counts as a fail.
      </Notice>,
    );
  }
  if (a.status === "timeout") {
    notes.push(
      <Notice key="t" tone="strong" title="Timed out">
        The answers arrived after the server deadline, so the attempt counts as a fail.
      </Notice>,
    );
  }
  if (a.status === "abandoned") {
    notes.push(
      <Notice key="a" tone="strong" title="Abandoned">
        The attempt was never submitted and the deadline passed, so it counts as a fail.
      </Notice>,
    );
  }
  if (st?.locked_until) {
    notes.push(
      <Notice key="l" title="Locked">
        This topic is locked until {fmtDateTime(st.locked_until)}.
      </Notice>,
    );
  }
  if (a.passed && st?.recheck_on) {
    notes.push(
      <Notice key="r" title="Passed">
        A re-check falls due on {fmtDate(st.recheck_on)}.
      </Notice>,
    );
  }

  return (
    <div className="flex flex-col gap-16">
      <PageHeader
        index={4}
        back={{ href: "/history/", label: "History" }}
        title={data.title}
        description={`${trackName(a.track)} · quiz result`}
        actions={
          <>
            {canRetry && (
              <Button asChild variant="outline" className={cn(btn, "border-foreground")}>
                <Link href={quizHref(a.topic)}>Try again</Link>
              </Button>
            )}
            <Button asChild className={btn}>
              <Link href={trackHref(a.track)}>Back to track</Link>
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-12 gap-x-6 gap-y-10">
        <div className="col-span-12 flex flex-col gap-4 lg:col-span-6">
          <div className="label-caps">Score</div>
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2">
            <span className="numeral text-[6rem] sm:text-[8rem]">{fmtScore(a.score)}</span>
            <span className="text-2xl font-medium text-muted-foreground">%</span>
            <span className="font-mono text-sm text-muted-foreground">
              / pass {data.pass_mark !== null ? `${data.pass_mark}%` : "–"}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {a.passed ? (
              <Tag solid>{STATUS_LABEL[a.status]}</Tag>
            ) : (
              <>
                <span aria-hidden className="hatch inline-block h-5 w-8 border border-foreground" />
                <Tag>{STATUS_LABEL[a.status]}</Tag>
              </>
            )}
          </div>
        </div>
        <Stat
          className="col-span-6 sm:col-span-4 lg:col-span-2"
          size="md"
          label="Pass mark"
          value={data.pass_mark ?? "–"}
          unit={data.pass_mark !== null ? "%" : undefined}
        />
        <Stat className="col-span-6 sm:col-span-4 lg:col-span-2" size="md" label="Time taken" value={fmtDuration(a.duration_s)} />
        <Stat
          className="col-span-12 sm:col-span-4 lg:col-span-2"
          size="md"
          label="Finished"
          value={fmtDate(a.finished)}
          hint={fmtTime(a.finished)}
        />
      </div>

      {notes.length > 0 && <div className="flex flex-col gap-3">{notes}</div>}

      {per.length > 0 && (
        <div className="grid grid-cols-12 gap-x-6 gap-y-16">
          <Section label="By question" className="col-span-12 lg:col-span-6">
            <QuestionStrip per={per} />
          </Section>
          <Section label="Time per question" className="col-span-12 lg:col-span-6">
            <TimeChart per={per} />
          </Section>
        </div>
      )}

      {data.questions.length > 0 && (
        <Section label="Question review" title={`${data.questions.length} questions`}>
          <div className="flex flex-col">
            {data.questions.map((q, i) => (
              <QuestionReview key={q.id} q={q} n={i + 1} p={perById[q.id]} />
            ))}
          </div>
        </Section>
      )}
    </div>
  );
}

function QuestionStrip({ per }: { per: PerQuestion[] }) {
  const right = per.filter((p) => p.correct >= 1).length;
  const partly = per.filter((p) => p.correct > 0 && p.correct < 1).length;
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        {right} of {per.length} fully correct{partly ? `, ${partly} partly` : ""}.
      </p>
      <div className="grid gap-[2px]" style={{ gridTemplateColumns: `repeat(${per.length}, minmax(0, 1fr))` }}>
        {per.map((p, i) => (
          <a
            key={p.id}
            href={`#q-${i + 1}`}
            aria-label={`Question ${i + 1}: ${verdict(p.correct).text}`}
            className="group flex flex-col gap-1.5"
          >
            <span className="relative block h-16 border border-foreground bg-background">
              <span
                className="absolute inset-x-0 bottom-0 bg-foreground transition-[height] duration-500"
                style={{ height: `${Math.round(Math.max(0, Math.min(1, p.correct)) * 100)}%` }}
              />
            </span>
            <span className="text-center font-mono text-[0.6875rem] text-muted-foreground group-hover:text-foreground">
              {pad(i + 1)}
            </span>
          </a>
        ))}
      </div>
    </div>
  );
}

const chartConfig = { seconds: { label: "Seconds", color: INK } } satisfies ChartConfig;

function TimeChart({ per }: { per: PerQuestion[] }) {
  const rows = per.map((p, i) => ({ q: pad(i + 1), seconds: p.seconds, correct: p.correct }));
  const total = per.reduce((s, p) => s + p.seconds, 0);
  const longest = per.reduce((best, p, i) => (p.seconds > per[best].seconds ? i : best), 0);
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        {fmtDuration(total)} in total; longest on question {longest + 1} at {fmtDuration(per[longest].seconds)}.
      </p>
      <ChartContainer config={chartConfig} className="aspect-auto h-[180px] w-full">
        <BarChart data={rows} margin={{ top: 4, right: 0, bottom: 0, left: -16 }}>
          <CartesianGrid {...grid} />
          <XAxis dataKey="q" {...axis} interval={0} />
          <YAxis {...axis} allowDecimals={false} width={44} />
          <ChartTooltip
            cursor={{ fill: "var(--paper)" }}
            content={
              <ChartTooltipContent
                hideIndicator
                labelFormatter={(_, payload) => `Question ${Number(payload?.[0]?.payload?.q ?? 0)}`}
                formatter={(value) => fmtDuration(Number(value))}
              />
            }
          />
          <Bar dataKey="seconds" radius={0} isAnimationActive={false}>
            {rows.map((r) => (
              <Cell key={r.q} fill={r.correct >= 1 ? INK : r.correct > 0 ? STEEL : ASH} />
            ))}
          </Bar>
        </BarChart>
      </ChartContainer>
      <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
        {[
          [INK, "Correct"],
          [STEEL, "Partly"],
          [ASH, "Wrong"],
        ].map(([c, l]) => (
          <span key={l} className="inline-flex items-center gap-1.5">
            <span aria-hidden className="inline-block size-2.5" style={{ background: c }} />
            {l}
          </span>
        ))}
      </div>
    </div>
  );
}

function Block({ label, children, code }: { label: string; children: React.ReactNode; code?: boolean }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="label-caps">{label}</div>
      <div
        className={cn(
          "border-l-2 border-foreground bg-[var(--paper)] px-4 py-3 text-sm leading-relaxed",
          code ? "overflow-x-auto font-mono text-[0.8125rem] whitespace-pre" : "whitespace-pre-wrap",
        )}
      >
        {children}
      </div>
    </div>
  );
}

function QuestionReview({ q, n, p }: { q: ResultQuestion; n: number; p: PerQuestion | undefined }) {
  const correct = p?.correct ?? 0;
  const v = verdict(correct);
  const meta = [
    TYPE_LABEL[q.type],
    p?.difficulty ? `Level ${p.difficulty}${LEVEL_LABEL[p.difficulty] ? ` · ${LEVEL_LABEL[p.difficulty]}` : ""}` : null,
    fmtDuration(p?.seconds ?? 0),
    `${Math.round(correct * 100)}%`,
  ].filter(Boolean);
  return (
    <article id={`q-${n}`} className="flex scroll-mt-24 flex-col gap-6 border-b border-border py-10 first:pt-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
        <h3 className="flex items-baseline gap-3 text-xl font-semibold tracking-[-0.02em]">
          <span className="font-mono text-sm text-muted-foreground">{pad(n)}</span>
          Question {n}
        </h3>
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm">
          <span className={cn("inline-flex items-center gap-1.5", correct > 0 ? "font-semibold" : "font-bold")}>
            <span aria-hidden className="font-mono">
              {v.glyph}
            </span>
            {v.text}
          </span>
          <span className="text-muted-foreground">{meta.join(" · ")}</span>
        </div>
      </div>
      <Markdown className="max-w-[78ch]">{q.prompt}</Markdown>
      <QuestionBody q={q} />
      {q.explain && (
        <Notice title="Why">
          <Markdown className="text-sm text-foreground">{q.explain}</Markdown>
        </Notice>
      )}
    </article>
  );
}

function QuestionBody({ q }: { q: ResultQuestion }) {
  if (q.type === "mcq") {
    return (
      <ul className="flex flex-col gap-2">
        {q.options.map((opt, i) => {
          const right = i === q.answer;
          const chosen = i === q.chosen;
          const note = right ? (chosen ? "Correct answer, your choice" : "Correct answer") : chosen ? "Your choice" : null;
          return (
            <li
              key={i}
              className={cn(
                "flex items-start gap-4 px-4 py-3",
                right ? "border-2 border-foreground font-semibold" : chosen ? "border border-dashed border-foreground" : "border border-border text-muted-foreground",
              )}
            >
              <span aria-hidden className="mt-0.5 w-4 font-mono text-sm">
                {right ? "■" : chosen ? "×" : "□"}
              </span>
              <Markdown className="min-w-0 flex-1">{opt}</Markdown>
              {note && <span className="label-caps shrink-0 text-foreground">{note}</span>}
            </li>
          );
        })}
        {q.chosen === null && <li className="text-sm text-muted-foreground">You did not choose an option.</li>}
      </ul>
    );
  }
  if (q.type === "short") {
    return (
      <div className="grid grid-cols-12 gap-x-6 gap-y-6">
        <div className="col-span-12 md:col-span-6">
          <Block label="Your answer">{q.your_answer || "No answer given."}</Block>
        </div>
        <div className="col-span-12 md:col-span-6">
          <Block label={q.match === "regex" ? "Accepted pattern" : "Accepted answer"}>
            {q.accept.map(String).join("   or   ")}
          </Block>
        </div>
      </div>
    );
  }
  if (q.type === "code") {
    const passed = q.tests.filter((t) => t.passed).length;
    return (
      <div className="flex flex-col gap-8">
        <div className="grid grid-cols-12 gap-x-6 gap-y-6">
          <div className="col-span-12 min-w-0 lg:col-span-6">
            <Block label="Your code" code>
              {q.your_answer || "No answer given."}
            </Block>
          </div>
          <div className="col-span-12 min-w-0 lg:col-span-6">
            <Block label="Reference solution" code>
              {q.solution}
            </Block>
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <div className="label-caps">
            Tests: {passed} of {q.tests.length} passed
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-foreground text-left">
                  <th scope="col" className="label-caps py-2 pr-6 font-semibold">Expression</th>
                  <th scope="col" className="label-caps py-2 pr-6 font-semibold">Expected</th>
                  <th scope="col" className="label-caps py-2 font-semibold">Result</th>
                </tr>
              </thead>
              <tbody>
                {q.tests.map((t, i) => (
                  <tr key={i} className="border-b border-border align-top">
                    <td className="py-2 pr-6 font-mono text-[0.8125rem]">{t.expr}</td>
                    <td className="py-2 pr-6 font-mono text-[0.8125rem]">{JSON.stringify(t.expected)}</td>
                    <td className={cn("py-2", t.passed ? "font-medium" : "font-bold")}>
                      <span aria-hidden className="mr-1.5 font-mono">
                        {t.passed ? "■" : "×"}
                      </span>
                      {t.passed ? "Passed" : "Failed"}
                      {!t.passed && t.error && (
                        <span className="ml-2 font-mono text-xs font-normal text-muted-foreground">{t.error}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-8">
      <div className="grid grid-cols-12 gap-x-6 gap-y-6">
        <div className="col-span-12 lg:col-span-6">
          <Block label="Your answer">{q.your_answer || "No answer given."}</Block>
        </div>
        <div className="col-span-12 lg:col-span-6">
          <Block label="Model answer">
            <Markdown className="text-sm whitespace-normal">{q.model_answer}</Markdown>
          </Block>
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <div className="label-caps">
          Rubric: {q.ticked.length} of {q.rubric.length} covered
        </div>
        <ul className="flex flex-col">
          {q.rubric.map((point, i) => {
            const on = q.ticked.includes(i);
            return (
              <li key={i} className="flex items-start gap-4 border-b border-border py-2.5">
                <span aria-hidden className="mt-0.5 font-mono text-sm">
                  {on ? "■" : "□"}
                </span>
                <span className="sr-only">{on ? "Covered: " : "Not covered: "}</span>
                <Markdown className={cn("min-w-0 flex-1 text-sm", !on && "text-muted-foreground")}>{point}</Markdown>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
