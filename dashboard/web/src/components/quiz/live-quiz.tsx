"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Send, Timer } from "lucide-react";
import { Markdown } from "@/components/swiss/markdown";
import { Bar, Chip, buttonClass, motion } from "@/components/kit";
import { LEVEL_LABEL, TYPE_LABEL } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ClientQuestion, QuizStart } from "@/lib/types";
import { editorKeys, isAnswered, type Answer, type QuizSession, type QuizState } from "./session";

const noAssist = {
  spellCheck: false,
  autoComplete: "off",
  autoCorrect: "off",
  autoCapitalize: "off",
  "data-gramm": "false",
} as const;

const fieldLabel = "label-caps mb-2 block";
const field = "border border-input bg-card transition-colors focus-visible:border-ocean";

const words = (t: string) => (t.trim() ? t.trim().split(/\s+/).length : 0);

function AnswerInput({
  q,
  value,
  onChange,
}: {
  q: ClientQuestion;
  value: Answer | undefined;
  onChange: (v: Answer) => void;
}) {
  const [count, setCount] = useState(() => words(typeof value === "string" ? value : ""));

  if (q.type === "mcq") {
    return (
      <fieldset data-options className="m-0 flex flex-col gap-2.5 border-0 p-0">
        <legend className="sr-only">Choose one answer</legend>
        {(q.options ?? []).map((opt, i) => {
          const selected = value === i;
          return (
            <label
              key={i}
              className={cn(
                "flex cursor-pointer items-start gap-4 rounded-xl border px-4 py-4 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ocean",
                selected
                  ? "border-ocean bg-ocean-soft [&_code]:bg-card [&_pre]:bg-card"
                  : "border-input bg-card hover:border-foreground hover:bg-paper",
              )}
            >
              <input type="radio" name="opt" className="sr-only" checked={selected} onChange={() => onChange(i)} />
              <span
                aria-hidden
                className={cn(
                  "grid size-7 shrink-0 place-items-center rounded-full font-mono text-xs font-semibold",
                  selected ? "bg-ocean text-white" : "bg-paper text-graphite",
                )}
              >
                {String.fromCharCode(65 + i)}
              </span>
              <Markdown className="min-w-0 flex-1 pt-0.5">{opt}</Markdown>
              <span
                aria-hidden
                className={cn(
                  "mt-1 grid size-5 shrink-0 place-items-center rounded-full border",
                  selected ? "border-ocean bg-ocean text-white" : "border-input bg-card text-transparent",
                )}
              >
                <Check className="size-3" strokeWidth={3} />
              </span>
            </label>
          );
        })}
      </fieldset>
    );
  }

  if (q.type === "short") {
    const number = q.answer_kind === "number";
    return (
      <label className="block">
        <span className={fieldLabel}>{number ? "Your answer (a number)" : "Your answer"}</span>
        <input
          type="text"
          {...noAssist}
          inputMode={number ? "decimal" : undefined}
          defaultValue={typeof value === "string" ? value : ""}
          onInput={(e) => onChange(e.currentTarget.value)}
          className={cn(field, "h-12 w-full max-w-[480px] rounded-lg px-3 font-mono text-base")}
        />
      </label>
    );
  }

  if (q.type === "code") {
    return (
      <label className="block">
        <span className={fieldLabel}>Your code (Python, not run until you submit)</span>
        <textarea
          wrap="off"
          rows={14}
          {...noAssist}
          defaultValue={typeof value === "string" ? value : (q.starter ?? "")}
          onKeyDown={editorKeys}
          onInput={(e) => onChange(e.currentTarget.value)}
          className={cn(
            field,
            "block w-full resize-y overflow-x-auto rounded-lg bg-paper p-4 font-mono text-[0.8125rem] leading-relaxed whitespace-pre [tab-size:4]",
          )}
        />
      </label>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <label className="block">
        <span className={fieldLabel}>Your answer, in your own words</span>
        <textarea
          rows={9}
          {...noAssist}
          defaultValue={typeof value === "string" ? value : ""}
          onInput={(e) => {
            setCount(words(e.currentTarget.value));
            onChange(e.currentTarget.value);
          }}
          className={cn(field, "block w-full resize-y rounded-lg p-4 font-mono text-sm leading-relaxed")}
        />
      </label>
      <span className="font-mono text-xs text-muted-foreground" aria-live="polite">
        {count} words
      </span>
    </div>
  );
}

export function LiveQuiz({ session, state, attempt }: { session: QuizSession; state: QuizState; attempt: QuizStart }) {
  const qs = attempt.questions;
  const idx = state.idx;
  const q = qs[idx];
  const last = idx === qs.length - 1;
  const done = qs.filter((x) => isAnswered(x, state.answers[x.id])).length;
  const open = qs.length - done;
  const scrollRef = useRef<HTMLDivElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const root = scrollRef.current;
    if (!root) return;
    const el = root.querySelector<HTMLElement>(
      "[data-options] input:checked, [data-options] input, textarea, input[type=text]",
    );
    el?.focus({ preventScroll: true });
    root.scrollTo(0, 0);
  }, [idx]);

  useEffect(() => {
    if (state.confirm) confirmRef.current?.focus();
  }, [state.confirm]);

  return (
    <div ref={scrollRef} className="fixed inset-0 z-50 overflow-y-auto bg-background text-foreground">
      <div className="sticky top-0 z-10 border-b border-border bg-card">
        <div className="mx-auto flex max-w-[960px] items-center justify-between gap-4 px-4 py-2.5 sm:px-8">
          <div className="min-w-0">
            <div className="label-caps truncate">{attempt.title}</div>
            <h1 className="mt-0.5 flex flex-wrap items-baseline gap-x-3 text-sm font-semibold">
              <span>
                Question <span className="font-mono">{idx + 1}</span> of <span className="font-mono">{qs.length}</span>
              </span>
              <span className="font-mono text-xs font-normal text-muted-foreground">
                {done} of {qs.length} answered
              </span>
            </h1>
          </div>
          <div
            role="timer"
            aria-label="Time left"
            className={cn(
              "inline-flex h-10 shrink-0 items-center gap-2 rounded-lg border px-3 font-mono text-xl font-semibold tabular-nums tracking-[-0.02em]",
              state.low ? "border-cherry-line bg-cherry-soft text-cherry-deep" : "border-border bg-paper text-foreground",
            )}
          >
            <Timer className="size-4" aria-hidden />
            {state.clock}
          </div>
        </div>
        <Bar value={done} max={qs.length} tone="ocean" className="h-1 rounded-none" label="Questions answered" />
      </div>

      <div className="mx-auto flex max-w-[960px] flex-col gap-5 px-4 py-6 sm:px-8 sm:py-8">
        <div className="surface flex flex-col gap-6 p-5 sm:p-8">
          <motion.div
            key={q.id}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.2 }}
            className="flex flex-col gap-6"
          >
            <div className="flex flex-wrap items-center gap-2">
              <Chip tone="ocean">{TYPE_LABEL[q.type]}</Chip>
              {LEVEL_LABEL[q.difficulty] && <Chip>{LEVEL_LABEL[q.difficulty]}</Chip>}
            </div>

            <Markdown className="text-[1.0625rem] leading-relaxed">{q.prompt}</Markdown>

            <AnswerInput key={q.id} q={q} value={state.answers[q.id]} onChange={(v) => session.setAnswer(q.id, v)} />
          </motion.div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
            <button type="button" className={buttonClass("outline")} disabled={idx === 0} onClick={() => session.go(idx - 1)}>
              <ChevronLeft className="size-4" aria-hidden />
              Previous
            </button>
            {last ? (
              <button type="button" className={buttonClass("ocean")} onClick={session.askSubmit}>
                <Send className="size-4" aria-hidden />
                Submit quiz
              </button>
            ) : (
              <button type="button" className={buttonClass("solid")} onClick={() => session.go(idx + 1)}>
                Next
                <ChevronRight className="size-4" aria-hidden />
              </button>
            )}
          </div>

          {state.confirm && (
            <div
              role="alertdialog"
              aria-label="Confirm submit"
              className="rounded-xl border border-ocean-line bg-ocean-soft p-5 text-sm"
            >
              <p>
                <strong className="font-semibold text-ocean-deep">Submit the quiz? </strong>
                {open ? `${open} question${open === 1 ? " is" : "s are"} unanswered. ` : "Every question has an answer. "}
                You cannot come back.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button ref={confirmRef} type="button" className={buttonClass("ocean")} onClick={() => void session.submit()}>
                  Submit now
                </button>
                <button type="button" className={buttonClass("outline")} onClick={session.cancelSubmit}>
                  Keep working
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="surface flex flex-col gap-4 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2">
            <h2 className="label-caps text-foreground">Questions</h2>
            <div aria-hidden className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-full bg-ocean" />
                Answered
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-full bg-foreground" />
                Current
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-full border border-input bg-card" />
                Unanswered
              </span>
            </div>
          </div>
          <nav aria-label="Questions" className="flex flex-wrap gap-2">
            {qs.map((x, i) => {
              const answered = isAnswered(x, state.answers[x.id]);
              const current = i === idx;
              return (
                <button
                  key={x.id}
                  type="button"
                  aria-current={current ? "true" : undefined}
                  aria-label={`Question ${i + 1}${answered ? ", answered" : ""}`}
                  onClick={() => session.go(i)}
                  className={cn(
                    "grid size-9 place-items-center rounded-full border font-mono text-xs font-medium tabular-nums transition-colors",
                    current
                      ? "border-foreground bg-foreground text-background"
                      : answered
                        ? "border-ocean bg-ocean text-white hover:border-ocean-deep hover:bg-ocean-deep"
                        : "border-input bg-card text-foreground hover:border-foreground",
                    current && answered && "ring-2 ring-ocean ring-offset-2 ring-offset-card",
                  )}
                >
                  {i + 1}
                </button>
              );
            })}
          </nav>
          {!last && (
            <div>
              <button type="button" onClick={session.askSubmit} className={buttonClass("ghost", "sm", "-ml-3")}>
                Submit quiz early
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
