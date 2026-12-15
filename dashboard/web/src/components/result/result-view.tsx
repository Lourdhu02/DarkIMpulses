"use client";

import Link from "next/link";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Bar, BarChart, CartesianGrid, Cell, XAxis, YAxis } from "recharts";
import { Check, CircleSlash, Clock, ListChecks, Minus, RotateCcw, X } from "lucide-react";
import { EmptyState, ErrorState, LoadingBlock, Notice, PageHeader } from "@/components/swiss";
import { Markdown } from "@/components/swiss/markdown";
import { AnimatePresence, Chip, CountUp, Panel, PanelHeader, Ring, Stagger, StaggerItem, buttonClass, motion } from "@/components/kit";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { axis, grid } from "@/components/charts/theme";
import { Pills } from "@/components/tracks/pills";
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

const OCEAN = "var(--ocean)";
const PARTLY = "var(--chart-4)";
const CHERRY = "var(--cherry)";

type Filter = "all" | "wrong";
type Grade = "right" | "partly" | "wrong";

const grade = (correct: number): Grade => (correct >= 1 ? "right" : correct > 0 ? "partly" : "wrong");

function verdict(correct: number) {
  if (correct >= 1) return { text: "Correct" };
  if (correct > 0) return { text: `Partly (${Math.round(correct * 100)}%)` };
  return { text: "Wrong" };
}

function Verdict({ correct, className }: { correct: number; className?: string }) {
  const g = grade(correct);
  const Icon = g === "right" ? Check : g === "partly" ? Minus : X;
  return (
    <Chip tone={g === "wrong" ? "cherry" : g === "right" ? "ocean" : "neutral"} icon={<Icon className="size-3.5" aria-hidden />} className={className}>
      {verdict(correct).text}
    </Chip>
  );
}

export function ResultView() {
  const id = useSearchParams().get("id") ?? "";
  const query = useAttempt(id);

  if (!id) {
    return (
      <div>
        <PageHeader back={{ href: "/history/", label: "History" }} title="Result" />
        <EmptyState title="No attempt chosen">
          Open a result from the history page.
          <div className="mt-4">
            <Link href="/history/" className={buttonClass("solid", "sm")}>
              Go to history
            </Link>
          </div>
        </EmptyState>
      </div>
    );
  }
  if (query.isPending) return <LoadingBlock rows={6} />;
  if (query.error) {
    return (
      <div>
        <PageHeader back={{ href: "/history/", label: "History" }} title="Result" />
        <ErrorState error={query.error} retry={() => void query.refetch()} />
      </div>
    );
  }
  return <Result data={query.data} />;
}

function Fact({ label, value, hint }: { label: string; value: React.ReactNode; hint?: React.ReactNode }) {
  return (
    <div className="min-w-0 rounded-lg bg-paper p-3">
      <dt className="label-caps">{label}</dt>
      <dd className="mt-1 truncate font-mono text-sm font-semibold tabular-nums">{value}</dd>
      {hint && <dd className="truncate text-xs text-muted-foreground">{hint}</dd>}
    </div>
  );
}

function Result({ data }: { data: AttemptResult }) {
  const a = data.attempt;
  const st = data.state;
  const per = a.per_question ?? [];
  const perById = Object.fromEntries(per.map((p) => [p.id, p]));
  const canRetry = !!st && !st.locked_until && !!a.topic && !a.passed;
  const [filter, setFilter] = useState<Filter>("all");

  const numbered = data.questions.map((q, i) => ({ q, n: i + 1 }));
  const missed = numbered.filter(({ q }) => (perById[q.id]?.correct ?? 0) < 1);
  const shown = filter === "wrong" ? missed : numbered;

  const jump = (n: number) => {
    setFilter("all");
    requestAnimationFrame(() => document.getElementById(`q-${n}`)?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  const hasScore = typeof a.score === "number";
  const score = hasScore ? Math.round(a.score * 10) / 10 : 0;
  const tone = a.passed ? "ocean" : "cherry";
  const right = per.filter((p) => p.correct >= 1).length;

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

  const actions = (
    <>
      {canRetry && (
        <Link href={quizHref(a.topic)} className={buttonClass("ocean")}>
          <RotateCcw className="size-4" aria-hidden />
          Try again
        </Link>
      )}
      <Link href={trackHref(a.track)} className={buttonClass(canRetry ? "outline" : "solid")}>
        Back to track
      </Link>
    </>
  );

  return (
    <>
      <PageHeader
        back={{ href: "/history/", label: "History" }}
        title={data.title}
        description={`${trackName(a.track)} · quiz result`}
        actions={actions}
      />

      <Stagger className="grid grid-cols-12 gap-5">
        <Panel className={cn("col-span-12 flex flex-col gap-5", per.length > 0 ? "xl:col-span-4" : "xl:col-span-6")}>
          <div className="flex items-center gap-5">
            <Ring value={score} size={140} stroke={13} tone={tone} label="Score">
              <div>
                <div className="flex items-baseline justify-center">
                  {hasScore ? (
                    <CountUp value={score} decimals={Number.isInteger(score) ? 0 : 1} className="numeral text-4xl" />
                  ) : (
                    <span className="numeral text-4xl">–</span>
                  )}
                  <span className="text-sm font-semibold text-muted-foreground">%</span>
                </div>
                <div className="label-caps mt-1.5 text-[0.5625rem] leading-none">Score</div>
              </div>
            </Ring>
            <div className="flex min-w-0 flex-col items-start gap-2">
              <Chip
                tone={tone}
                icon={a.passed ? <Check className="size-3.5" aria-hidden /> : <CircleSlash className="size-3.5" aria-hidden />}
              >
                {STATUS_LABEL[a.status]}
              </Chip>
              <div className="text-sm text-muted-foreground">
                Pass mark{" "}
                <span className="font-mono font-semibold text-foreground">
                  {data.pass_mark !== null ? `${data.pass_mark}%` : "–"}
                </span>
              </div>
              {per.length > 0 && (
                <div className="text-sm text-muted-foreground">
                  <span className="font-mono font-semibold text-foreground">
                    {right}/{per.length}
                  </span>{" "}
                  fully correct
                </div>
              )}
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-3">
            <Fact label="Time taken" value={fmtDuration(a.duration_s)} />
            <Fact label="Finished" value={fmtDate(a.finished)} hint={fmtTime(a.finished)} />
          </dl>
        </Panel>

        {per.length > 0 && (
          <>
            <Panel className="col-span-12 md:col-span-6 xl:col-span-4">
              <PanelHeader label="By question" icon={<ListChecks className="size-4 text-ocean" />} className="mb-4" />
              <QuestionStrip per={per} onJump={jump} />
            </Panel>
            <Panel className="col-span-12 md:col-span-6 xl:col-span-4">
              <PanelHeader label="Time per question" icon={<Clock className="size-4" />} className="mb-4" />
              <TimeChart per={per} />
            </Panel>
          </>
        )}

        {notes.length > 0 && (
          <StaggerItem className={cn("col-span-12 flex flex-col gap-3", per.length === 0 && "xl:col-span-6")}>{notes}</StaggerItem>
        )}

        {data.questions.length > 0 && (
          <>
            <StaggerItem className="col-span-12 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-baseline gap-3">
                <h2 className="label-caps text-foreground">Question review</h2>
                <span className="text-sm text-muted-foreground">
                  {shown.length} of {data.questions.length} questions
                </span>
              </div>
              <Pills
                name="result-filter"
                label="Filter questions"
                value={filter}
                onChange={setFilter}
                options={[
                  { id: "all", label: "All", count: numbered.length },
                  { id: "wrong", label: "Wrong only", count: missed.length },
                ]}
              />
            </StaggerItem>

            <StaggerItem className="col-span-12 flex flex-col gap-5">
              <AnimatePresence initial={false}>
                {shown.map(({ q, n }) => (
                  <QuestionReview key={q.id} q={q} n={n} p={perById[q.id]} />
                ))}
              </AnimatePresence>
              {shown.length === 0 && (
                <EmptyState title="Nothing wrong in this attempt">
                  <button type="button" onClick={() => setFilter("all")} className={buttonClass("outline", "sm", "mt-2")}>
                    Show all questions
                  </button>
                </EmptyState>
              )}
            </StaggerItem>
          </>
        )}

        <StaggerItem className="col-span-12 flex flex-wrap items-center justify-end gap-2">{actions}</StaggerItem>
      </Stagger>
    </>
  );
}

function QuestionStrip({ per, onJump }: { per: PerQuestion[]; onJump: (n: number) => void }) {
  const right = per.filter((p) => p.correct >= 1).length;
  const partly = per.filter((p) => p.correct > 0 && p.correct < 1).length;
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        {right} of {per.length} fully correct{partly ? `, ${partly} partly` : ""}.
      </p>
      <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${per.length}, minmax(0, 1fr))` }}>
        {per.map((p, i) => {
          const g = grade(p.correct);
          const Icon = g === "right" ? Check : g === "partly" ? Minus : X;
          return (
            <a
              key={p.id}
              href={`#q-${i + 1}`}
              onClick={(e) => {
                e.preventDefault();
                onJump(i + 1);
              }}
              aria-label={`Question ${i + 1}: ${verdict(p.correct).text}`}
              className="group flex min-w-0 flex-col gap-1.5"
            >
              <span
                className={cn(
                  "relative block h-16 overflow-hidden rounded-md border transition-transform duration-200 group-hover:-translate-y-0.5",
                  g === "wrong" ? "border-cherry-line bg-cherry-soft" : "border-ocean-line bg-ocean-soft",
                )}
              >
                <motion.span
                  className={cn("absolute inset-x-0 bottom-0", g === "wrong" ? "bg-cherry" : g === "partly" ? "bg-chart-4" : "bg-ocean")}
                  initial={{ height: 0 }}
                  animate={{ height: g === "wrong" ? "100%" : `${Math.round(Math.max(0, Math.min(1, p.correct)) * 100)}%` }}
                  transition={{ duration: 0.5, delay: i * 0.03 }}
                />
                <Icon
                  aria-hidden
                  strokeWidth={3}
                  className={cn("absolute inset-x-0 top-1 mx-auto size-3", g === "partly" ? "text-ocean-deep" : "text-white")}
                />
              </span>
              <span className="truncate text-center font-mono text-[0.6875rem] text-muted-foreground group-hover:text-foreground">
                {pad(i + 1)}
              </span>
            </a>
          );
        })}
      </div>
      <Legend />
    </div>
  );
}

function Legend() {
  return (
    <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
      {[
        [OCEAN, "Correct"],
        [PARTLY, "Partly"],
        [CHERRY, "Wrong"],
      ].map(([c, l]) => (
        <span key={l} className="inline-flex items-center gap-1.5">
          <span aria-hidden className="inline-block size-2.5 rounded-full" style={{ background: c }} />
          {l}
        </span>
      ))}
    </div>
  );
}

const chartConfig = { seconds: { label: "Seconds", color: OCEAN } } satisfies ChartConfig;

function TimeChart({ per }: { per: PerQuestion[] }) {
  const rows = per.map((p, i) => ({ q: pad(i + 1), seconds: p.seconds, correct: p.correct }));
  const total = per.reduce((s, p) => s + p.seconds, 0);
  const longest = per.reduce((best, p, i) => (p.seconds > per[best].seconds ? i : best), 0);
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        {fmtDuration(total)} in total; longest on question {longest + 1} at {fmtDuration(per[longest].seconds)}.
      </p>
      <ChartContainer config={chartConfig} className="aspect-auto h-[104px] w-full">
        <BarChart data={rows} margin={{ top: 4, right: 0, bottom: 0, left: -16 }}>
          <CartesianGrid {...grid} />
          <XAxis dataKey="q" {...axis} interval="preserveStartEnd" />
          <YAxis {...axis} allowDecimals={false} width={44} tickCount={3} />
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
          <Bar dataKey="seconds" radius={[3, 3, 0, 0]} isAnimationActive={false}>
            {rows.map((r) => (
              <Cell key={r.q} fill={r.correct >= 1 ? OCEAN : r.correct > 0 ? PARTLY : CHERRY} />
            ))}
          </Bar>
        </BarChart>
      </ChartContainer>
      <Legend />
    </div>
  );
}

function Block({
  label,
  children,
  code,
  tone,
}: {
  label: string;
  children: React.ReactNode;
  code?: boolean;
  tone?: "ocean" | "cherry";
}) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="label-caps">{label}</div>
      <div
        className={cn(
          "h-full rounded-lg border px-4 py-3 text-sm leading-relaxed",
          tone === "ocean"
            ? "border-ocean-line bg-ocean-soft"
            : tone === "cherry"
              ? "border-cherry-line bg-cherry-soft"
              : "border-border bg-paper",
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
  const g = grade(correct);
  const meta = [
    TYPE_LABEL[q.type],
    p?.difficulty ? `Level ${p.difficulty}${LEVEL_LABEL[p.difficulty] ? ` · ${LEVEL_LABEL[p.difficulty]}` : ""}` : null,
    fmtDuration(p?.seconds ?? 0),
    `${Math.round(correct * 100)}%`,
  ].filter(Boolean);
  return (
    <motion.article
      id={`q-${n}`}
      layout="position"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
      className="surface flex scroll-mt-24 flex-col gap-5 p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <h3 className="flex items-center gap-3 text-base font-semibold tracking-[-0.01em]">
          <span
            className={cn(
              "grid size-7 shrink-0 place-items-center rounded-full font-mono text-xs",
              g === "right" ? "bg-ocean text-white" : g === "wrong" ? "bg-cherry text-white" : "bg-paper text-graphite",
            )}
          >
            {n}
          </span>
          Question {n}
        </h3>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          <span className="text-muted-foreground">{meta.join(" · ")}</span>
          <Verdict correct={correct} />
        </div>
      </div>
      <Markdown className="max-w-[78ch]">{q.prompt}</Markdown>
      <QuestionBody q={q} right={g === "right"} />
      {q.explain && (
        <Notice title="Why">
          <Markdown className="text-sm text-foreground">{q.explain}</Markdown>
        </Notice>
      )}
    </motion.article>
  );
}

function QuestionBody({ q, right }: { q: ResultQuestion; right: boolean }) {
  const mine = right ? "ocean" : "cherry";
  if (q.type === "mcq") {
    return (
      <ul className="flex flex-col gap-2">
        {q.options.map((opt, i) => {
          const correct = i === q.answer;
          const chosen = i === q.chosen;
          const note = correct ? (chosen ? "Correct answer, your choice" : "Correct answer") : chosen ? "Your choice" : null;
          return (
            <li
              key={i}
              className={cn(
                "flex items-start gap-3 rounded-lg border px-4 py-3",
                correct
                  ? "border-ocean-line bg-ocean-soft font-medium [&_code]:bg-card [&_pre]:bg-card"
                  : chosen
                    ? "border-cherry-line bg-cherry-soft [&_code]:bg-card [&_pre]:bg-card"
                    : "border-border text-muted-foreground",
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "mt-0.5 grid size-5 shrink-0 place-items-center rounded-full",
                  correct ? "bg-ocean text-white" : chosen ? "bg-cherry text-white" : "border border-input bg-card",
                )}
              >
                {correct ? <Check className="size-3" strokeWidth={3} /> : chosen ? <X className="size-3" strokeWidth={3} /> : null}
              </span>
              <Markdown className="min-w-0 flex-1">{opt}</Markdown>
              {note && (
                <span className={cn("label-caps shrink-0 pt-0.5", correct ? "text-ocean-deep" : "text-cherry-deep")}>{note}</span>
              )}
            </li>
          );
        })}
        {q.chosen === null && <li className="text-sm text-muted-foreground">You did not choose an option.</li>}
      </ul>
    );
  }
  if (q.type === "short") {
    return (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Block label="Your answer" tone={mine}>
          {q.your_answer || "No answer given."}
        </Block>
        <Block label={q.match === "regex" ? "Accepted pattern" : "Accepted answer"} tone="ocean">
          {q.accept.map(String).join("   or   ")}
        </Block>
      </div>
    );
  }
  if (q.type === "code") {
    const passed = q.tests.filter((t) => t.passed).length;
    return (
      <div className="flex flex-col gap-5">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Block label="Your code" code>
            {q.your_answer || "No answer given."}
          </Block>
          <Block label="Reference solution" code>
            {q.solution}
          </Block>
        </div>
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-3">
            <div className="label-caps">Tests</div>
            <Chip tone={q.tests.length > 0 && passed === q.tests.length ? "ocean" : "cherry"}>
              {passed} of {q.tests.length} passed
            </Chip>
          </div>
          <ul className="divide-y divide-border rounded-lg border border-border">
            {q.tests.map((t, i) => (
              <li key={i} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 px-3 py-2 text-sm">
                <span
                  className={cn(
                    "inline-flex w-16 shrink-0 items-center gap-1.5 self-center text-xs font-semibold",
                    t.passed ? "text-ocean-deep" : "text-cherry-deep",
                  )}
                >
                  {t.passed ? <Check className="size-3.5" aria-hidden /> : <X className="size-3.5" aria-hidden />}
                  {t.passed ? "Passed" : "Failed"}
                </span>
                <code className="min-w-0 break-all font-mono text-[0.8125rem]">{t.expr}</code>
                <span className="min-w-0 break-all font-mono text-[0.8125rem] text-muted-foreground">
                  expected {JSON.stringify(t.expected)}
                </span>
                {!t.passed && t.error && (
                  <span className="min-w-0 basis-full break-words pl-20 font-mono text-xs text-cherry-deep">{t.error}</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Block label="Your answer">{q.your_answer || "No answer given."}</Block>
        <Block label="Model answer" tone="ocean">
          <Markdown className="text-sm whitespace-normal">{q.model_answer}</Markdown>
        </Block>
      </div>
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-3">
          <div className="label-caps">Rubric</div>
          <Chip tone={q.ticked.length > 0 ? "ocean" : "neutral"}>
            {q.ticked.length} of {q.rubric.length} covered
          </Chip>
        </div>
        <ul className="flex flex-col gap-1.5">
          {q.rubric.map((point, i) => {
            const on = q.ticked.includes(i);
            return (
              <li
                key={i}
                className={cn(
                  "flex items-start gap-3 rounded-lg border px-3 py-2",
                  on ? "border-ocean-line bg-ocean-soft" : "border-border",
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "mt-0.5 grid size-5 shrink-0 place-items-center rounded-full",
                    on ? "bg-ocean text-white" : "border border-input bg-card",
                  )}
                >
                  {on && <Check className="size-3" strokeWidth={3} />}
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
