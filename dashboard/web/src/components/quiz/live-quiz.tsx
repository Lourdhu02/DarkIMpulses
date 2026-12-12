"use client";

import { useEffect, useRef, useState } from "react";
import { Markdown } from "@/components/swiss/markdown";
import { Meter, Tag } from "@/components/swiss";
import { Button } from "@/components/ui/button";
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
const btn = "h-9 rounded-none px-4";
const outlineBtn = cn(btn, "border-foreground");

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
      <fieldset data-options className="m-0 flex flex-col gap-2 border-0 p-0">
        <legend className="sr-only">Choose one answer</legend>
        {(q.options ?? []).map((opt, i) => {
          const selected = value === i;
          return (
            <label
              key={i}
              className={cn(
                "flex cursor-pointer items-start gap-4 border px-4 py-4 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-foreground",
                selected
                  ? "border-foreground bg-foreground text-background [&_code]:bg-white/15 [&_pre]:bg-white/10"
                  : "border-[var(--ash)] hover:border-foreground",
              )}
            >
              <input type="radio" name="opt" className="sr-only" checked={selected} onChange={() => onChange(i)} />
              <span aria-hidden className={cn("mt-0.5 font-mono text-xs", selected ? "text-background" : "text-muted-foreground")}>
                {String.fromCharCode(65 + i)}
              </span>
              <Markdown className="min-w-0 flex-1">{opt}</Markdown>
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
          className="h-12 w-full max-w-[480px] border border-foreground bg-background px-3 font-mono text-base outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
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
          className="block w-full resize-y overflow-x-auto border border-foreground bg-[var(--paper)] p-4 font-mono text-[0.8125rem] leading-relaxed whitespace-pre outline-none [tab-size:4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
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
          className="block w-full resize-y border border-foreground bg-background p-4 text-[0.9375rem] leading-relaxed outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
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
      <div className="sticky top-0 z-10 border-b border-foreground bg-background">
        <div className="mx-auto flex max-w-[960px] items-center justify-between gap-6 px-5 py-4 sm:px-8">
          <div className="min-w-0">
            <div className="label-caps truncate">{attempt.title}</div>
            <h1 className="mt-1 text-lg font-semibold tracking-[-0.01em]">
              Question <span className="font-mono">{idx + 1}</span> of <span className="font-mono">{qs.length}</span>
            </h1>
          </div>
          <div
            role="timer"
            aria-label="Time left"
            className={cn(
              "shrink-0 px-3 py-1 font-mono text-3xl font-medium tabular-nums tracking-[-0.02em] sm:text-4xl",
              state.low ? "bg-foreground text-background" : "text-foreground",
            )}
          >
            {state.clock}
          </div>
        </div>
        <Meter value={done} max={qs.length} />
      </div>

      <div className="mx-auto flex max-w-[960px] flex-col gap-10 px-5 py-10 sm:px-8">
        <div className="flex items-center gap-2">
          <Tag>{TYPE_LABEL[q.type]}</Tag>
          {LEVEL_LABEL[q.difficulty] && <Tag>{LEVEL_LABEL[q.difficulty]}</Tag>}
        </div>

        <Markdown className="text-[1.0625rem] leading-relaxed">{q.prompt}</Markdown>

        <AnswerInput key={q.id} q={q} value={state.answers[q.id]} onChange={(v) => session.setAnswer(q.id, v)} />

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-foreground pt-6">
          <Button type="button" variant="outline" className={outlineBtn} disabled={idx === 0} onClick={() => session.go(idx - 1)}>
            Previous
          </Button>
          <span className="font-mono text-xs text-muted-foreground">
            {done} of {qs.length} answered
          </span>
          {last ? (
            <Button type="button" className={btn} onClick={session.askSubmit}>
              Submit quiz
            </Button>
          ) : (
            <Button type="button" className={btn} onClick={() => session.go(idx + 1)}>
              Next
            </Button>
          )}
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
                  "size-10 border font-mono text-sm tabular-nums transition-colors",
                  answered ? "border-foreground bg-foreground text-background" : "border-[var(--ash)] hover:border-foreground",
                  current && "outline-2 outline-offset-2 outline-foreground",
                )}
              >
                {i + 1}
              </button>
            );
          })}
        </nav>

        {!last && (
          <div>
            <button
              type="button"
              onClick={session.askSubmit}
              className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              Submit quiz early
            </button>
          </div>
        )}

        {state.confirm && (
          <div role="alertdialog" aria-label="Confirm submit" className="border-l-2 border-foreground bg-[var(--paper)] p-5 text-sm">
            <p>
              <strong className="font-semibold">Submit the quiz? </strong>
              {open ? `${open} question${open === 1 ? " is" : "s are"} unanswered. ` : "Every question has an answer. "}
              You cannot come back.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button ref={confirmRef} type="button" className={btn} onClick={() => void session.submit()}>
                Submit now
              </Button>
              <Button type="button" variant="outline" className={outlineBtn} onClick={session.cancelSubmit}>
                Keep working
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
