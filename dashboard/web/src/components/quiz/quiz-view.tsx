"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ErrorState, LoadingBlock, Notice, PageHeader, Section, Stat } from "@/components/swiss";
import { Markdown } from "@/components/swiss/markdown";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api";
import { TYPE_LABEL, fmtDateTime, pad, resultHref, trackHref, trackName } from "@/lib/format";
import { useQuizInfo } from "@/lib/queries";
import type { QuestionType, QuizInfo } from "@/lib/types";
import { cn } from "@/lib/utils";
import { LiveQuiz } from "./live-quiz";
import { QuizSession, type ReviewOut } from "./session";

const btn = "h-9 rounded-none px-4";
const outlineBtn = cn(btn, "border-foreground");

export function QuizView() {
  const topic = useSearchParams().get("topic") ?? "";
  return <QuizRunner key={topic} topic={topic} />;
}

function QuizRunner({ topic }: { topic: string }) {
  const router = useRouter();
  const [session] = useState(() => new QuizSession(topic, (href) => router.push(href)));
  const state = useSyncExternalStore(session.subscribe, session.getSnapshot, session.getSnapshot);
  const info = useQuizInfo(topic);

  useEffect(() => () => session.dispose(), [session]);

  const screen = state.screen;
  const attempt = state.attempt;

  if (screen.kind === "live" && attempt) return <LiveQuiz session={session} state={state} attempt={attempt} />;

  if (screen.kind === "violation" && attempt) {
    return <ViolationScreen reason={screen.reason} track={attempt.track} attemptId={attempt.attempt_id} />;
  }

  if (screen.kind === "error") return <StartError error={screen.error} info={info.data ?? null} />;

  if (screen.kind === "grading") {
    return (
      <div>
        <PageHeader index={2} kicker={attempt?.title ?? "Quiz"} title="Grading" />
        <p role="status" className="text-sm text-muted-foreground">
          Checking answers and running code tests. This can take a few seconds.
        </p>
      </div>
    );
  }

  if (screen.kind === "submit-failed") {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader index={2} kicker={attempt?.title ?? "Quiz"} title="Submit failed" />
        <ErrorState error={screen.error} />
        <p className="text-sm">If the deadline had passed, the attempt is recorded as abandoned.</p>
        <div>
          <Button asChild variant="outline" className={outlineBtn}>
            <Link href={attempt ? trackHref(attempt.track) : "/tracks/"}>Back to track</Link>
          </Button>
        </div>
      </div>
    );
  }

  if (screen.kind === "review" && attempt) return <RubricReview session={session} out={screen.out} title={attempt.title} />;

  if (!topic) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader index={2} back={{ href: "/tracks/", label: "Tracks" }} title="No quiz chosen" />
        <p className="text-sm text-muted-foreground">Open a quiz from a track page.</p>
      </div>
    );
  }
  if (info.isPending) return <LoadingBlock rows={6} />;
  if (info.error) return <StartError error={info.error} info={null} />;

  return <Rules info={info.data} session={session} starting={state.starting} startError={state.startError} />;
}

function StartError({ error, info }: { error: unknown; info: QuizInfo | null }) {
  const api = error instanceof ApiError ? error : null;
  const locked = typeof api?.body.locked_until === "string" ? api.body.locked_until : null;
  const message = error instanceof Error ? error.message : "Something went wrong.";
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        index={2}
        back={info ? { href: trackHref(info.track), label: trackName(info.track) } : { href: "/tracks/", label: "Tracks" }}
        title={api?.code === "violation" ? "Attempt ended" : "The quiz cannot start"}
      />
      <Notice tone="strong">
        <p>
          {message}
          {locked ? ` It unlocks on ${fmtDateTime(locked)}.` : ""}
        </p>
      </Notice>
      <div>
        <Button asChild variant="outline" className={outlineBtn}>
          <Link href={info ? trackHref(info.track) : "/tracks/"}>Back to track</Link>
        </Button>
      </div>
    </div>
  );
}

function ViolationScreen({ reason, track, attemptId }: { reason: string; track: string; attemptId: string }) {
  const first = useRef<HTMLAnchorElement>(null);
  useEffect(() => first.current?.focus(), []);
  return (
    <div className="flex flex-col gap-8">
      <PageHeader index={2} kicker="Quiz" title="Attempt ended" />
      <Notice tone="strong" title="Rule broken">
        <p>{reason}.</p>
      </Notice>
      <p className="max-w-[62ch] text-[0.9375rem] leading-relaxed">
        The attempt is recorded as a violation and counts as a fail. The topic is locked for the cooldown period before you
        can try again.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button asChild className={btn}>
          <Link ref={first} href={trackHref(track)}>
            Back to track
          </Link>
        </Button>
        <Button asChild variant="outline" className={outlineBtn}>
          <Link href={resultHref(attemptId)}>View record</Link>
        </Button>
      </div>
    </div>
  );
}

const RULES = (info: QuizInfo, kinds: string) => [
  "The quiz runs in fullscreen. Leaving fullscreen (including pressing Esc), switching tab or window, or the window losing focus ends the attempt at once as a fail.",
  "Copy, cut, paste, right-click, Print Screen and developer-tools shortcuts also end the attempt.",
  "Opening the app in a second tab, reloading or navigating away ends the attempt.",
  `The clock runs on the server. At zero your answers are submitted as they stand. The pool holds ${kinds}.`,
  "Code is written in a plain editor with no completion and cannot be run. Its tests run once, after you submit.",
  "For written answers you see the model answer after submitting and tick the rubric points you covered. That is the only step outside the proctored part.",
  `A fail or a violation locks this topic for ${info.cooldown_hours} hours.`,
];

function Rules({
  info,
  session,
  starting,
  startError,
}: {
  info: QuizInfo;
  session: QuizSession;
  starting: boolean;
  startError: string | null;
}) {
  const locked = info.state.locked_until;
  const kinds = Object.entries(info.types)
    .map(([k, n]) => `${n} ${TYPE_LABEL[k as QuestionType].toLowerCase()}`)
    .join(", ");

  return (
    <div className="flex flex-col gap-16">
      <PageHeader
        index={2}
        back={{ href: trackHref(info.track), label: trackName(info.track) }}
        title={info.title}
        description={
          <>
            {trackName(info.track)} <span className="text-[var(--ash)]">·</span> {info.phase}
          </>
        }
      />

      <div className="grid grid-cols-12 gap-x-6 gap-y-10">
        <Stat
          className="col-span-12 sm:col-span-4"
          size="xl"
          label="Questions"
          value={info.draw}
          hint={`Drawn from a pool of ${info.pool}`}
        />
        <Stat className="col-span-12 sm:col-span-4" size="xl" label="Time limit" value={info.time_limit_min} unit="min" />
        <Stat className="col-span-12 sm:col-span-4" size="xl" label="Pass mark" value={info.pass_mark} unit="%" />
      </div>

      {(locked || info.attempt_open) && (
        <div className="flex flex-col gap-3">
          {locked && (
            <Notice title="Locked.">
              The last attempt did not pass. You can try again on {fmtDateTime(locked)}.
            </Notice>
          )}
          {info.attempt_open && (
            <Notice tone="strong" title="An attempt is already open.">
              Starting again here ends that attempt as a violation.
            </Notice>
          )}
        </div>
      )}

      <Section label="Rules">
        <ol className="flex flex-col">
          {RULES(info, kinds).map((rule, i) => (
            <li key={i} className="grid grid-cols-[2.5rem_1fr] gap-x-4 border-b border-border py-3 text-[0.9375rem] leading-relaxed">
              <span className="font-mono text-xs leading-7 text-muted-foreground">{pad(i + 1)}</span>
              <span className="max-w-[72ch]">{rule}</span>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-sm text-muted-foreground">
          Keyboard: <kbd className="font-mono text-foreground">Alt+N</kbd> next question,{" "}
          <kbd className="font-mono text-foreground">Alt+P</kbd> previous. In the code editor Tab indents, so use these to
          move on.
        </p>
      </Section>

      <div className="grid grid-cols-12 gap-x-6 gap-y-4">
        <Notice className="col-span-12 lg:col-span-8" title="What this does and does not do.">
          These checks make looking things up on this computer costly. They cannot see a phone, a second computer or a book
          on the desk. The result only means something if you answer unaided.
        </Notice>
        <p className="col-span-12 text-sm text-muted-foreground lg:col-span-8">
          Before you start, silence notifications and close anything that might take focus: a pop-up that grabs focus counts
          as leaving.
        </p>
      </div>

      <div className="flex flex-col gap-4 border-t border-foreground pt-6">
        {startError && <Notice tone="strong">{startError}</Notice>}
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" className={btn} disabled={!!locked || starting} onClick={() => void session.start()}>
            Enter fullscreen and start
          </Button>
          <Button asChild variant="ghost" className={cn(btn, "hover:bg-transparent hover:underline")}>
            <Link href={trackHref(info.track)}>Not now</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

function RubricReview({ session, out, title }: { session: QuizSession; out: ReviewOut; title: string }) {
  const [ticks, setTicks] = useState<Record<string, number[]>>(() =>
    Object.fromEntries(out.items.map((item) => [item.id, []])),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => window.scrollTo(0, 0), []);

  const toggle = (id: string, i: number, on: boolean) =>
    setTicks((t) => ({ ...t, [id]: on ? [...t[id].filter((x) => x !== i), i] : t[id].filter((x) => x !== i) }));

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      await session.saveRubric(ticks);
    } catch (err) {
      setError(err);
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-16">
      <PageHeader
        index={2}
        kicker={title}
        title="Mark your written answers"
        description="The proctored part is over. Compare each answer with the model answer and tick only what you actually wrote. Do this now: if you leave, unticked answers score zero after 30 minutes."
      />
      {out.items.map((item, n) => {
        const blank = !item.your_answer.trim();
        return (
          <Section key={item.id} label={`Written answer ${n + 1} of ${out.items.length}`}>
            <div className="flex flex-col gap-8">
              <Markdown className="text-[1.0625rem]">{item.prompt}</Markdown>
              <div className="grid grid-cols-12 gap-x-6 gap-y-8">
                <div className="col-span-12 lg:col-span-6">
                  <div className="label-caps mb-2">Your answer</div>
                  <div className="border-l-2 border-foreground bg-[var(--paper)] px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap">
                    {blank ? "No answer given." : item.your_answer}
                  </div>
                </div>
                <div className="col-span-12 lg:col-span-6">
                  <div className="label-caps mb-2">Model answer</div>
                  <div className="border-l-2 border-foreground bg-[var(--paper)] px-4 py-3">
                    <Markdown className="text-sm">{item.model_answer}</Markdown>
                  </div>
                </div>
              </div>
              <fieldset className="m-0 border-0 p-0">
                <legend className="label-caps mb-3">
                  {blank ? "No answer, so no points can be ticked" : "Tick each point your answer really covered"}
                </legend>
                <div className="flex flex-col">
                  {item.rubric.map((point, i) => (
                    <label
                      key={i}
                      className={cn(
                        "flex items-start gap-4 border-b border-border py-3",
                        blank ? "cursor-not-allowed opacity-50" : "cursor-pointer hover:bg-[var(--paper)]",
                      )}
                    >
                      <input
                        type="checkbox"
                        disabled={blank}
                        checked={ticks[item.id]?.includes(i) ?? false}
                        onChange={(e) => toggle(item.id, i, e.target.checked)}
                        className="mt-1 size-4 shrink-0 accent-foreground"
                      />
                      <Markdown className="min-w-0 flex-1 text-sm">{point}</Markdown>
                    </label>
                  ))}
                </div>
              </fieldset>
            </div>
          </Section>
        );
      })}
      <div className="flex flex-col gap-4 border-t border-foreground pt-6">
        {error !== null && <ErrorState error={error} />}
        <div>
          <Button type="button" className={btn} disabled={saving} onClick={() => void save()}>
            Save and see results
          </Button>
        </div>
      </div>
    </div>
  );
}
