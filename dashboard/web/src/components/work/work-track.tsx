"use client";

import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { Check, ChevronDown, GraduationCap, RotateCw, Search } from "lucide-react";
import { EmptyState, ErrorState, LoadingBlock, PageHeader, Tag } from "@/components/swiss";
import { Input } from "@/components/ui/input";
import { AnimatePresence, Bar, Chip, CountUp, EASE, LayoutGroup, Panel, Ring, Stagger, StaggerItem, motion } from "@/components/kit";
import { useWorkTrack } from "@/lib/queries";
import { TRACKS, WORK_STATUS_LABEL, WORK_TYPE_LABEL, fmtDate, itemHref, pad, quizHref, trackName } from "@/lib/format";
import type { WorkItem, WorkStatus, WorkTrack, WorkType } from "@/lib/types";
import { cn } from "@/lib/utils";
import { StartOrOpen, WORK_GLYPH, WORK_STATUSES, WorkStatusMark, smallOutline } from "./work-shared";

const back = { href: "/work/", label: "Work" };
type Filter = "all" | WorkStatus;
type TypeFilter = "all" | WorkType;

const isDone = (x: WorkItem) => x.status === "done" || x.status === "review_due";
const fold = { folded: { opacity: 0, height: 0 }, unfolded: { opacity: 1, height: "auto" } };

interface PillOption<T extends string> {
  id: T;
  label: string;
  count: number;
  glyph?: string;
  alert?: boolean;
}

function Pills<T extends string>({
  label,
  layoutId,
  value,
  onChange,
  options,
}: {
  label: string;
  layoutId: string;
  value: T;
  onChange: (v: T) => void;
  options: PillOption<T>[];
}) {
  return (
    <div className="grid grid-cols-[3.25rem_minmax(0,1fr)] items-start gap-2">
      <span className="label-caps pt-2">{label}</span>
      <div role="group" aria-label={`Filter by ${label.toLowerCase()}`} className="flex flex-wrap gap-1">
        {options.map((o) => {
          const active = value === o.id;
          return (
            <button
              key={o.id}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(o.id)}
              className={cn(
                "relative inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors",
                active ? "text-background" : "text-muted-foreground hover:bg-paper hover:text-foreground",
              )}
            >
              {active && (
                <motion.span
                  layoutId={layoutId}
                  className="absolute inset-0 rounded-full bg-foreground"
                  transition={{ type: "spring", stiffness: 400, damping: 32 }}
                />
              )}
              {o.glyph && (
                <span aria-hidden className="relative font-mono leading-none">
                  {o.glyph}
                </span>
              )}
              <span className="relative">{o.label}</span>
              <span className={cn("relative font-mono tabular-nums", active ? "text-background/75" : o.alert && "text-cherry-deep")}>{o.count}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Row({ x }: { x: WorkItem }) {
  const reviewed = !!x.next_review && isDone(x);
  return (
    <motion.li
      variants={fold}
      initial="folded"
      animate="unfolded"
      exit="folded"
      transition={{ duration: 0.22, ease: EASE }}
      className="overflow-hidden border-b border-border last:border-b-0"
    >
      <div className="group/row grid grid-cols-[1.75rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 px-4 py-2.5 transition-colors hover:bg-paper sm:px-5 @4xl:grid-cols-[1.75rem_7.5rem_minmax(0,1fr)_4.5rem_5rem_3.75rem_6.75rem_2rem_auto]">
        <span className="font-mono text-xs tabular-nums text-muted-foreground">{pad(x.order)}</span>
        <Link
          href={itemHref(x.id)}
          className="truncate text-sm font-medium transition-colors group-hover/row:text-ocean-deep @4xl:order-2"
        >
          {x.title}
        </Link>
        <StartOrOpen id={x.id} title={x.title} status={x.status} small className="@4xl:order-last" />
        <div className="col-span-2 col-start-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 @4xl:contents">
          <WorkStatusMark status={x.status} className="@4xl:order-1" />
          <span className="inline-flex @4xl:order-3">
            <Tag>{WORK_TYPE_LABEL[x.type] ?? x.type}</Tag>
          </span>
          <span className={cn("inline-flex @4xl:order-4", !x.difficulty && "hidden @4xl:inline-flex")}>
            {x.difficulty && (
              <Chip
                tone={x.difficulty === "hard" ? "cherry" : "neutral"}
                className={cn("h-5 px-2 text-[0.6875rem] capitalize", x.difficulty === "easy" && "text-muted-foreground")}
              >
                {x.difficulty}
              </Chip>
            )}
          </span>
          <span className={cn("font-mono text-xs tabular-nums text-muted-foreground @4xl:order-5 @4xl:text-right", !x.minutes && "hidden @4xl:block")}>
            {x.minutes ? `${x.minutes} min` : ""}
          </span>
          <span
            title={reviewed ? "Next review" : undefined}
            className={cn(
              "inline-flex items-center gap-1 whitespace-nowrap text-xs @4xl:order-6",
              x.status === "review_due" ? "font-medium text-cherry-deep" : "text-muted-foreground",
              !reviewed && "hidden @4xl:inline-flex",
            )}
          >
            {reviewed && x.next_review && (
              <>
                <RotateCw aria-hidden className="size-3" />
                <span className="sr-only">Next review</span>
                {fmtDate(x.next_review)}
              </>
            )}
          </span>
          <span
            title={x.leetcode ? "Submitted on LeetCode" : undefined}
            className={cn("inline-flex items-center gap-0.5 font-mono text-[0.6875rem] font-semibold text-ocean-deep @4xl:order-7", !x.leetcode && "hidden @4xl:inline-flex")}
          >
            {x.leetcode && (
              <>
                <Check aria-hidden className="size-3" strokeWidth={3} />
                <span aria-hidden>LC</span>
                <span className="sr-only">Submitted on LeetCode</span>
              </>
            )}
          </span>
        </div>
      </div>
    </motion.li>
  );
}

function PhaseCard({
  index,
  title,
  note,
  quiz,
  items,
  total,
  done,
  open,
  filtering,
  onToggle,
}: {
  index: number;
  title: string;
  note?: string;
  quiz: string;
  items: WorkItem[];
  total: number;
  done: number;
  open: boolean;
  filtering: boolean;
  onToggle: () => void;
}) {
  const panelId = useId();
  const complete = total > 0 && done >= total;
  return (
    <section className="surface @container overflow-hidden">
      <div className="flex items-center gap-3 px-4 pt-3.5 sm:px-5">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={onToggle}
          className="group/phase flex min-w-0 flex-1 items-center gap-3 rounded-lg text-left"
        >
          <span
            className={cn(
              "grid size-8 shrink-0 place-items-center rounded-lg font-mono text-xs tabular-nums transition-colors",
              complete ? "bg-ocean-soft text-ocean-deep" : "bg-paper text-foreground group-hover/phase:bg-mist",
            )}
          >
            {complete ? <Check aria-hidden className="size-4" strokeWidth={2.5} /> : pad(index + 1)}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold tracking-[-0.01em]">{title}</span>
            <span className="block truncate text-xs text-muted-foreground">
              {done} of {total} done
              {filtering ? ` · ${items.length} shown` : ""}
            </span>
          </span>
          <ChevronDown
            aria-hidden
            className={cn("size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-hover/phase:text-foreground", open && "rotate-180")}
          />
        </button>
        {quiz && (
          <Link href={quizHref(quiz)} className={smallOutline}>
            <GraduationCap aria-hidden className="size-3.5" />
            <span className="hidden sm:inline">Phase quiz</span>
            <span className="sm:hidden">Quiz</span>
          </Link>
        )}
      </div>
      <div className="px-4 pb-3.5 pt-3 sm:px-5">
        <Bar value={done} max={total} label={`${title} progress`} />
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={panelId}
            variants={fold}
            initial="folded"
            animate="unfolded"
            exit="folded"
            transition={{ duration: 0.3, ease: EASE }}
            className="overflow-hidden"
          >
            {note && <p className="max-w-[72ch] border-t border-border px-4 py-3 text-sm text-muted-foreground sm:px-5">{note}</p>}
            {items.length === 0 ? (
              <p className="border-t border-border px-4 py-3 text-sm text-muted-foreground sm:px-5">No items in this phase.</p>
            ) : (
              <ul className="border-t border-border">
                <AnimatePresence initial={false}>
                  {items.map((x) => (
                    <Row key={x.id} x={x} />
                  ))}
                </AnimatePresence>
              </ul>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

function Detail({ t }: { t: WorkTrack }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [type, setType] = useState<TypeFilter>("all");
  const [q, setQ] = useState("");
  const [toggled, setToggled] = useState<Record<string, boolean>>({});

  const counts = useMemo(() => {
    const out: Record<Filter, number> = { all: t.items.length, not_started: 0, in_progress: 0, done: 0, review_due: 0, skipped: 0 };
    for (const x of t.items) out[x.status] += 1;
    return out;
  }, [t.items]);

  const types = useMemo(() => {
    const out = new Map<WorkType, number>();
    for (const x of t.items) out.set(x.type, (out.get(x.type) ?? 0) + 1);
    return [...out.entries()];
  }, [t.items]);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return t.items.filter(
      (x) => (filter === "all" || x.status === filter) && (type === "all" || x.type === type) && (!needle || x.title.toLowerCase().includes(needle)),
    );
  }, [t.items, filter, type, q]);

  const filtering = filter !== "all" || type !== "all" || q.trim() !== "";
  const clear = () => {
    setFilter("all");
    setType("all");
    setQ("");
  };

  const done = counts.done + counts.review_due;
  const total = t.items.length;
  const pct = total ? Math.round((100 * done) / total) : 0;

  const groups = t.phases.map((p) => {
    const all = t.items.filter((x) => x.phase === p.key);
    return {
      key: p.key,
      title: p.title,
      note: p.note,
      quiz: all.find((x) => x.quiz)?.quiz ?? "",
      items: shown.filter((x) => x.phase === p.key),
      total: all.length,
      done: all.filter(isDone).length,
    };
  });
  const orphansAll = t.items.filter((x) => !t.phases.some((p) => p.key === x.phase));
  if (orphansAll.length > 0) {
    groups.push({
      key: "",
      title: "Other",
      note: undefined,
      quiz: orphansAll.find((x) => x.quiz)?.quiz ?? "",
      items: shown.filter((x) => !t.phases.some((p) => p.key === x.phase)),
      total: orphansAll.length,
      done: orphansAll.filter(isDone).length,
    });
  }
  const visible = groups.map((g, index) => ({ ...g, index })).filter((g) => !filtering || g.items.length > 0);

  const statusOptions: PillOption<Filter>[] = [
    { id: "all", label: "All", count: counts.all },
    ...WORK_STATUSES.map((s) => ({
      id: s as Filter,
      label: WORK_STATUS_LABEL[s],
      count: counts[s],
      glyph: WORK_GLYPH[s],
      alert: s === "review_due" && counts[s] > 0,
    })),
  ];
  const typeOptions: PillOption<TypeFilter>[] = [
    { id: "all", label: "All", count: total },
    ...types.map(([id, count]) => ({ id: id as TypeFilter, label: WORK_TYPE_LABEL[id] ?? id, count })),
  ];

  return (
    <>
      <PageHeader
        back={back}
        title={t.title}
        description={
          total
            ? `${total} ${total === 1 ? "item" : "items"} in ${t.phases.length} ${t.phases.length === 1 ? "phase" : "phases"}.`
            : "No items in this track yet."
        }
      />
      {total === 0 ? (
        <EmptyState title="No items">
          Add them to <span className="font-mono text-xs">work/{t.track}/items.json</span>.
        </EmptyState>
      ) : (
        <Stagger className="grid grid-cols-12 gap-5">
          <Panel className="col-span-12 xl:col-span-5">
            <div className="flex items-center gap-5">
              <Ring value={done} max={total} size={104} stroke={10} label={`${t.title} progress`}>
                <CountUp value={pct} suffix="%" className="numeral text-2xl" />
              </Ring>
              <div className="min-w-0 flex-1">
                <div className="label-caps">Progress</div>
                <div className="mt-2.5 flex items-baseline gap-1.5">
                  <CountUp value={done} className="numeral text-4xl" />
                  <span className="text-sm text-muted-foreground">/ {total} done</span>
                </div>
                <div className="mt-4 flex flex-wrap gap-1.5">
                  <Chip tone="ocean">
                    <span aria-hidden className="font-mono leading-none">
                      {WORK_GLYPH.done}
                    </span>
                    {counts.done} done
                  </Chip>
                  <Chip tone={counts.review_due > 0 ? "cherry" : "neutral"} className={cn(counts.review_due === 0 && "text-muted-foreground")}>
                    <span aria-hidden className="font-mono leading-none">
                      {WORK_GLYPH.review_due}
                    </span>
                    {counts.review_due} review due
                  </Chip>
                  <Chip>
                    <span aria-hidden className="font-mono leading-none">
                      {WORK_GLYPH.in_progress}
                    </span>
                    {counts.in_progress} in progress
                  </Chip>
                  <Chip className="text-muted-foreground">
                    <span aria-hidden className="font-mono leading-none">
                      {WORK_GLYPH.not_started}
                    </span>
                    {counts.not_started} not started
                  </Chip>
                  {counts.skipped > 0 && (
                    <Chip className="text-muted-foreground">
                      <span aria-hidden className="font-mono leading-none">
                        {WORK_GLYPH.skipped}
                      </span>
                      {counts.skipped} skipped
                    </Chip>
                  )}
                </div>
              </div>
            </div>
          </Panel>

          <Panel className="col-span-12 xl:col-span-7">
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative min-w-0 flex-1 basis-56">
                  <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    type="search"
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="Search titles"
                    aria-label="Search titles"
                    className="h-9 border-input bg-card pl-9 shadow-none focus-visible:border-ocean"
                  />
                </div>
                <span aria-live="polite" className="font-mono text-xs tabular-nums text-muted-foreground">
                  {shown.length} of {total} shown
                </span>
                <button type="button" onClick={clear} disabled={!filtering} className={smallOutline}>
                  Clear
                </button>
              </div>
              <LayoutGroup>
                <Pills label="Status" layoutId="work-status-pill" value={filter} onChange={setFilter} options={statusOptions} />
                {types.length > 1 && <Pills label="Type" layoutId="work-type-pill" value={type} onChange={setType} options={typeOptions} />}
              </LayoutGroup>
            </div>
          </Panel>

          <StaggerItem className="col-span-12 flex min-w-0 flex-col">
            <AnimatePresence initial={false}>
              {visible.map((g) => {
                const complete = g.total > 0 && g.done >= g.total;
                const open = toggled[g.key] ?? (filtering || !complete);
                return (
                  <motion.div
                    key={g.key || "other"}
                    variants={fold}
                    initial="folded"
                    animate="unfolded"
                    exit="folded"
                    transition={{ duration: 0.3, ease: EASE }}
                    className="overflow-hidden"
                  >
                    <div className="pb-5">
                      <PhaseCard
                        index={g.index}
                        title={g.title}
                        note={g.note}
                        quiz={g.quiz}
                        items={g.items}
                        total={g.total}
                        done={g.done}
                        open={open}
                        filtering={filtering}
                        onToggle={() => setToggled((s) => ({ ...s, [g.key]: !open }))}
                      />
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
            {visible.length === 0 && (
              <EmptyState title="No items match">
                <p>Nothing in this track fits the current search and filters.</p>
                <button type="button" onClick={clear} className={cn(smallOutline, "mt-3")}>
                  Clear filters
                </button>
              </EmptyState>
            )}
          </StaggerItem>
        </Stagger>
      )}
    </>
  );
}

export function WorkTrackView({ id }: { id: string }) {
  const known = TRACKS.some((t) => t.id === id);
  const track = useWorkTrack(known ? id : "");

  if (!known) {
    return (
      <>
        <PageHeader back={back} title="Unknown track" />
        <ErrorState error={new Error(`There is no track called "${id}".`)} />
        <Link href="/work/" className={cn(smallOutline, "mt-4")}>
          Back to Work
        </Link>
      </>
    );
  }
  if (track.isLoading) {
    return (
      <>
        <PageHeader back={back} title={trackName(id)} />
        <LoadingBlock rows={6} />
      </>
    );
  }
  if (track.error || !track.data) {
    return (
      <>
        <PageHeader back={back} title={trackName(id)} />
        <ErrorState error={track.error} retry={() => track.refetch()} />
      </>
    );
  }
  return <Detail t={track.data} />;
}
