"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ClipboardList, Keyboard, Lock, Maximize, ShieldCheck } from "lucide-react";
import { EmptyState, ErrorState, LoadingBlock, Notice, PageHeader, StatusMark } from "@/components/swiss";
import { Markdown } from "@/components/swiss/markdown";
import { Chip, CountUp, Panel, PanelHeader, Stagger, buttonClass } from "@/components/kit";
import { ApiError } from "@/lib/api";
import { TYPE_LABEL, fmtDateTime, resultHref, trackHref, trackName } from "@/lib/format";
import { useQuizInfo } from "@/lib/queries";
import type { QuestionType, QuizInfo } from "@/lib/types";
import { cn } from "@/lib/utils";
import { LiveQuiz } from "./live-quiz";
import { QuizSession, type ReviewOut } from "./session";

const frame = "mx-auto w-full max-w-5xl";
const narrow = "mx-auto w-full max-w-2xl";

const fmtBest = (score: number | null | undefined) =>
  score === null || score === undefined ? "—" : `${Math.round(score * 10) / 10}%`;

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
      <div className={narrow}>
        <PageHeader kicker={attempt?.title ?? "Quiz"} title="Grading" />
        <div className="surface flex flex-col gap-4 p-5 sm:p-6">
          <p role="status" className="flex items-center gap-2.5 text-sm text-muted-foreground">
            <span aria-hidden className="size-2 shrink-0 animate-pulse rounded-full bg-ocean" />
            Checking answers and running code tests. This can take a few seconds.
          </p>
          <LoadingBlock rows={2} />
        </div>
      </div>
    );
  }

  if (screen.kind === "submit-failed") {
    return (
      <div className={narrow}>
        <PageHeader kicker={attempt?.title ?? "Quiz"} title="Submit failed" />
        <div className="surface flex flex-col gap-4 p-5 sm:p-6">
          <ErrorState error={screen.error} />
          <p className="text-sm">If the deadline had passed, the attempt is recorded as abandoned.</p>
          <div>
            <Link href={attempt ? trackHref(attempt.track) : "/tracks/"} className={buttonClass("outline")}>
              Back to track
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (screen.kind === "review" && attempt) return <RubricReview session={session} out={screen.out} title={attempt.title} />;

  if (!topic) {
    return (
      <div className={narrow}>
        <PageHeader back={{ href: "/tracks/", label: "Tracks" }} title="No quiz chosen" />
        <EmptyState title="No quiz chosen">
          Open a quiz from a track page.
          <div className="mt-4">
            <Link href="/tracks/" className={buttonClass("solid", "sm")}>
              Go to tracks
            </Link>
          </div>
        </EmptyState>
      </div>
    );
  }
  if (info.isPending) {
    return (
      <div className={frame}>
        <LoadingBlock rows={6} />
      </div>
    );
  }
  if (info.error) return <StartError error={info.error} info={null} />;

  return <Rules info={info.data} session={session} starting={state.starting} startError={state.startError} />;
}

function StartError({ error, info }: { error: unknown; info: QuizInfo | null }) {
  const api = error instanceof ApiError ? error : null;
  const locked = typeof api?.body.locked_until === "string" ? api.body.locked_until : null;
  const message = error instanceof Error ? error.message : "Something went wrong.";
  return (
    <div className={narrow}>
      <PageHeader
        back={info ? { href: trackHref(info.track), label: trackName(info.track) } : { href: "/tracks/", label: "Tracks" }}
        title={api?.code === "violation" ? "Attempt ended" : "The quiz cannot start"}
      />
      <div className="surface flex flex-col gap-4 p-5 sm:p-6">
        <Notice tone="strong">
          <p>
            {message}
            {locked ? ` It unlocks on ${fmtDateTime(locked)}.` : ""}
          </p>
        </Notice>
        <div>
          <Link href={info ? trackHref(info.track) : "/tracks/"} className={buttonClass("outline")}>
            Back to track
          </Link>
        </div>
      </div>
    </div>
  );
}

function ViolationScreen({ reason, track, attemptId }: { reason: string; track: string; attemptId: string }) {
  const first = useRef<HTMLAnchorElement>(null);
  useEffect(() => first.current?.focus(), []);
  return (
    <div className={narrow}>
      <PageHeader kicker="Quiz" title="Attempt ended" />
      <div className="surface flex flex-col gap-4 p-5 sm:p-6">
        <Notice tone="strong" title="Rule broken">
          <p>{reason}.</p>
        </Notice>
        <p className="max-w-[62ch] text-sm leading-relaxed">
          The attempt is recorded as a violation and counts as a fail. The topic is locked for the cooldown period before
          you can try again.
        </p>
        <div className="flex flex-wrap gap-2">
          <Link ref={first} href={trackHref(track)} className={buttonClass("solid")}>
            Back to track
          </Link>
          <Link href={resultHref(attemptId)} className={buttonClass("outline")}>
            View record
          </Link>
        </div>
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

function Fact({ label, value, unit, hint }: { label: string; value: React.ReactNode; unit?: string; hint?: string }) {
  return (
    <div className="min-w-0 rounded-lg bg-paper p-3">
      <div className="label-caps">{label}</div>
      <div className="mt-1.5 flex items-baseline gap-1">
        <span className="numeral text-3xl">{value}</span>
        {unit && <span className="text-xs font-medium text-muted-foreground">{unit}</span>}
      </div>
      {hint && <div className="mt-1.5 truncate text-xs text-muted-foreground">{hint}</div>}
    </div>
  );
}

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
  const types = Object.entries(info.types) as [QuestionType, number][];
  const kinds = types.map(([k, n]) => `${n} ${TYPE_LABEL[k].toLowerCase()}`).join(", ");

  return (
    <div className={frame}>
      <PageHeader
        back={{ href: trackHref(info.track), label: trackName(info.track) }}
        title={info.title}
        description={
          <>
            {trackName(info.track)} <span className="text-ash">·</span> {info.phase}
          </>
        }
      />

      <Stagger className="grid grid-cols-12 items-start gap-5">
        <Panel className="col-span-12 flex flex-col gap-5 lg:col-span-5">
          <PanelHeader
            label="The quiz"
            icon={<ClipboardList className="size-4 text-ocean" />}
            actions={<StatusMark status={info.state.status} />}
            className="mb-0"
          />

          <div className="grid grid-cols-2 gap-3">
            <Fact label="Questions" value={<CountUp value={info.draw} />} hint={`Drawn from a pool of ${info.pool}`} />
            <Fact label="Time limit" value={<CountUp value={info.time_limit_min} />} unit="min" hint="Server clock" />
            <Fact label="Pass mark" value={<CountUp value={info.pass_mark} />} unit="%" />
            <Fact label="Cooldown" value={<CountUp value={info.cooldown_hours} />} unit="h" hint="After a fail or violation" />
          </div>

          <div>
            <div className="label-caps mb-2">Question types in the pool</div>
            <div className="flex flex-wrap gap-2">
              {types.map(([k, n]) => (
                <Chip key={k}>
                  {TYPE_LABEL[k]}
                  <span className="font-mono text-muted-foreground">{n}</span>
                </Chip>
              ))}
            </div>
          </div>

          <dl className="grid grid-cols-3 gap-3 border-t border-border pt-4">
            {[
              ["Best", fmtBest(info.state.best)],
              ["Last", fmtBest(info.state.last_score)],
              ["Attempts", String(info.state.attempts)],
            ].map(([k, v]) => (
              <div key={k} className="min-w-0">
                <dt className="label-caps">{k}</dt>
                <dd className="mt-1 font-mono text-sm font-semibold tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>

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

          <div className="flex flex-col gap-3">
            {startError && <Notice tone="strong">{startError}</Notice>}
            <button
              type="button"
              className={buttonClass("ocean", "lg", "w-full")}
              disabled={!!locked || starting}
              onClick={() => void session.start()}
            >
              {locked ? <Lock className="size-4" aria-hidden /> : <Maximize className="size-4" aria-hidden />}
              Enter fullscreen and start
            </button>
            <Link href={trackHref(info.track)} className={buttonClass("ghost", "md", "w-full")}>
              Not now
            </Link>
          </div>
        </Panel>

        <Panel className="col-span-12 flex flex-col gap-5 lg:col-span-7">
          <PanelHeader label="Rules" icon={<ShieldCheck className="size-4 text-ocean" />} className="mb-0" />
          <ol className="flex flex-col gap-3">
            {RULES(info, kinds).map((rule, i) => (
              <li key={i} className="grid grid-cols-[1.75rem_1fr] gap-x-3 text-sm leading-relaxed">
                <span className="grid size-6 place-items-center rounded-full bg-paper font-mono text-[0.6875rem] font-semibold text-graphite">
                  {i + 1}
                </span>
                <span className="max-w-[72ch]">{rule}</span>
              </li>
            ))}
          </ol>
          <p className="flex items-start gap-2.5 rounded-lg bg-paper px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
            <Keyboard className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>
              <kbd className="rounded border border-border bg-card px-1 font-mono text-foreground">Alt+N</kbd> next question,{" "}
              <kbd className="rounded border border-border bg-card px-1 font-mono text-foreground">Alt+P</kbd> previous. In the
              code editor Tab indents, so use these to move on.
            </span>
          </p>
          <Notice title="What this does and does not do.">
            These checks make looking things up on this computer costly. They cannot see a phone, a second computer or a
            book on the desk. The result only means something if you answer unaided.
          </Notice>
          <p className="text-sm text-muted-foreground">
            Before you start, silence notifications and close anything that might take focus: a pop-up that grabs focus
            counts as leaving.
          </p>
        </Panel>
      </Stagger>
    </div>
  );
}

function AnswerBlock({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="label-caps">{label}</div>
      <div className="h-full rounded-lg border border-border bg-paper px-4 py-3 text-sm leading-relaxed">{children}</div>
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
    <div className={frame}>
      <PageHeader
        kicker={title}
        title="Mark your written answers"
        description="The proctored part is over. Compare each answer with the model answer and tick only what you actually wrote. Do this now: if you leave, unticked answers score zero after 30 minutes."
      />
      <Stagger className="grid grid-cols-12 gap-5">
        {out.items.map((item, n) => {
          const blank = !item.your_answer.trim();
          const picked = ticks[item.id]?.length ?? 0;
          return (
            <Panel key={item.id} className="col-span-12 flex flex-col gap-5">
              <PanelHeader
                label={`Written answer ${n + 1} of ${out.items.length}`}
                actions={
                  <Chip tone={picked > 0 ? "ocean" : "neutral"}>
                    {picked} of {item.rubric.length} ticked
                  </Chip>
                }
                className="mb-0"
              />
              <Markdown className="text-base">{item.prompt}</Markdown>
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <AnswerBlock label="Your answer">
                  <div className="whitespace-pre-wrap">{blank ? "No answer given." : item.your_answer}</div>
                </AnswerBlock>
                <AnswerBlock label="Model answer">
                  <Markdown className="text-sm">{item.model_answer}</Markdown>
                </AnswerBlock>
              </div>
              <fieldset className="m-0 border-0 p-0">
                <legend className="label-caps mb-2">
                  {blank ? "No answer, so no points can be ticked" : "Tick each point your answer really covered"}
                </legend>
                <div className="flex flex-col gap-1.5">
                  {item.rubric.map((point, i) => {
                    const on = ticks[item.id]?.includes(i) ?? false;
                    return (
                      <label
                        key={i}
                        className={cn(
                          "flex items-start gap-3 rounded-lg border px-3 py-2.5 transition-colors",
                          on ? "border-ocean-line bg-ocean-soft" : "border-border bg-card",
                          blank ? "cursor-not-allowed opacity-50" : "cursor-pointer hover:border-ocean-line",
                        )}
                      >
                        <input
                          type="checkbox"
                          disabled={blank}
                          checked={on}
                          onChange={(e) => toggle(item.id, i, e.target.checked)}
                          className="mt-1 size-4 shrink-0 accent-ocean"
                        />
                        <Markdown className="min-w-0 flex-1 text-sm">{point}</Markdown>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            </Panel>
          );
        })}
        <Panel className="col-span-12 flex flex-col gap-4">
          {error !== null && <ErrorState error={error} />}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">Saving records the ticks and opens the result.</p>
            <button type="button" className={buttonClass("ocean", "lg")} disabled={saving} onClick={() => void save()}>
              Save and see results
            </button>
          </div>
        </Panel>
      </Stagger>
    </div>
  );
}
