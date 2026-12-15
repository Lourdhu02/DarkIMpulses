"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, ExternalLink, FileCode, GraduationCap, Lightbulb, ListChecks, Timer } from "lucide-react";
import { toast } from "sonner";
import { ErrorState, KeyValue, LoadingBlock, Notice, PageHeader, Tag } from "@/components/swiss";
import { Markdown } from "@/components/swiss/markdown";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Chip, EASE, Panel, PanelHeader, Stagger, StaggerItem, motion } from "@/components/kit";
import { useWorkAction, useWorkItem } from "@/lib/queries";
import { WORK_TYPE_LABEL, fmtDate, fmtMinutes, itemHref, pad, quizHref, trackName, workHref } from "@/lib/format";
import type { WorkItemDetail, WorkSlim } from "@/lib/types";
import { cn } from "@/lib/utils";
import { WorkStatusMark, failMessage, outlineButton } from "@/components/work/work-shared";
import { ItemActions } from "./item-actions";
import { Folded } from "./folded";

const fallback = { href: "/work/", label: "Work" };
const STEPS = 6;

function LeetCodeTick({ item }: { item: WorkItemDetail }) {
  const action = useWorkAction();
  return (
    <span className="inline-flex items-center gap-2">
      <Checkbox
        id="leetcode"
        checked={item.leetcode}
        disabled={action.isPending}
        onCheckedChange={(v) =>
          action.mutate(
            { action: "flags", body: { id: item.id, leetcode: v === true } },
            {
              onSuccess: () => toast.success(v === true ? "LeetCode submission recorded" : "LeetCode tick removed"),
              onError: (err) => toast.error(failMessage(err)),
            },
          )
        }
        className="border-input data-checked:border-ocean data-checked:bg-ocean"
      />
      <Label htmlFor="leetcode" className="text-sm font-medium">
        Submitted
      </Label>
    </span>
  );
}

function StepMeter({ step }: { step: number }) {
  const filled = Math.max(0, Math.min(STEPS, step));
  return (
    <div
      role="meter"
      aria-label="Review step"
      aria-valuemin={0}
      aria-valuemax={STEPS}
      aria-valuenow={filled}
      className="flex gap-1"
    >
      {Array.from({ length: STEPS }, (_, i) => (
        <span key={i} className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-mist">
          {i < filled && (
            <motion.span
              className="absolute inset-0 origin-left rounded-full bg-ocean"
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.4, ease: EASE, delay: 0.15 + i * 0.06 }}
            />
          )}
        </span>
      ))}
    </div>
  );
}

function Neighbour({ item, label, align }: { item: WorkSlim | null; label: string; align: "left" | "right" }) {
  if (!item) return <span className="hidden sm:block" />;
  return (
    <Link
      href={itemHref(item.id)}
      className={cn("surface lift group flex min-w-0 items-center gap-3 p-4", align === "right" && "flex-row-reverse text-right")}
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-paper text-foreground transition-colors group-hover:bg-foreground group-hover:text-background">
        {align === "left" ? <ArrowLeft aria-hidden className="size-4" /> : <ArrowRight aria-hidden className="size-4" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="label-caps block">{label}</span>
        <span className="mt-0.5 block truncate text-sm font-medium">
          <span className="mr-2 font-mono text-xs text-muted-foreground">{pad(item.order)}</span>
          {item.title}
        </span>
      </span>
    </Link>
  );
}

function Side({ item }: { item: WorkItemDetail }) {
  const hasLeetCode = item.type === "problem" || item.leetcode || item.links.some((l) => /leetcode\.com/i.test(l.url));
  const due = item.status === "review_due";
  return (
    <aside className="surface flex flex-col gap-5 p-5 xl:sticky xl:top-9 xl:max-h-[calc(100vh-4.5rem)] xl:overflow-y-auto">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="label-caps">Status</div>
          <WorkStatusMark status={item.status} className="mt-2 text-sm" />
        </div>
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          <Tag>{WORK_TYPE_LABEL[item.type] ?? item.type}</Tag>
          {item.difficulty && (
            <Chip tone={item.difficulty === "hard" ? "cherry" : "neutral"} className={cn("capitalize", item.difficulty === "easy" && "text-muted-foreground")}>
              {item.difficulty}
            </Chip>
          )}
        </div>
      </div>

      {item.retired && <Notice title="Retired">Retired after the 60-day review.</Notice>}

      <ItemActions item={item} />

      <div className={cn("flex flex-col gap-2.5 rounded-lg border p-3.5", due ? "border-cherry-line bg-cherry-soft" : "border-border")}>
        <div className="flex items-baseline justify-between gap-3">
          <span className="label-caps">Review step</span>
          <span className="font-mono text-xs tabular-nums">{item.step ? `${item.step} of ${STEPS}` : "—"}</span>
        </div>
        <StepMeter step={item.step} />
        <div className="flex items-baseline justify-between gap-3 text-xs">
          <span className="text-muted-foreground">Next review</span>
          <span className={cn("font-medium tabular-nums", due && "text-cherry-deep")}>{item.next_review ? fmtDate(item.next_review) : "—"}</span>
        </div>
      </div>

      <KeyValue
        items={[
          ["Minutes spent", item.minutes_spent ? fmtMinutes(item.minutes_spent) : "—"],
          ["First done", item.first_done ? fmtDate(item.first_done) : "—"],
          ["Last review", item.last_review ? fmtDate(item.last_review) : "—"],
          ["Assisted", item.assisted === null ? "—" : item.assisted ? "Yes" : "No"],
          ...(hasLeetCode ? [["LeetCode", <LeetCodeTick key="lc" item={item} />] as [string, React.ReactNode]] : []),
        ]}
      />

      {item.note && (
        <div className="rounded-lg bg-paper p-3.5 text-sm">
          <div className="label-caps mb-1">Note</div>
          <p className="whitespace-pre-wrap text-graphite">{item.note}</p>
        </div>
      )}

      {item.links.length > 0 && (
        <div className="flex flex-col gap-2">
          <div className="label-caps">Links</div>
          <ul className="flex flex-wrap gap-1.5">
            {item.links.map((l) => (
              <li key={l.url} className="min-w-0 max-w-full">
                <a href={l.url} target="_blank" rel="noreferrer" title={l.url} className="group/link inline-flex max-w-full rounded-full">
                  <Chip
                    icon={<ExternalLink aria-hidden className="size-3 shrink-0" />}
                    className="h-7 max-w-full px-3 transition-colors group-hover/link:border-ocean-line group-hover/link:bg-ocean-soft group-hover/link:text-ocean-deep"
                  >
                    <span className="truncate">{l.label || l.url.replace(/^https?:\/\//, "")}</span>
                  </Chip>
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}

      {item.quiz && (
        <Link href={quizHref(item.quiz)} className={cn(outlineButton, "w-full")}>
          <GraduationCap aria-hidden className="size-4" />
          Take the phase quiz
        </Link>
      )}
    </aside>
  );
}

function Detail({ item }: { item: WorkItemDetail }) {
  const back = { href: workHref(item.track), label: trackName(item.track) };
  return (
    <>
      <PageHeader
        back={back}
        title={item.title}
        description={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <span className="label-caps text-foreground">
              {trackName(item.track)} · {item.phase_title}
            </span>
            <span className="font-mono text-xs tabular-nums">#{pad(item.order)}</span>
            {item.minutes > 0 && (
              <Chip icon={<Timer aria-hidden className="size-3" />} title="Estimated time">
                {item.minutes} min
              </Chip>
            )}
          </span>
        }
      />

      <Stagger className="grid grid-cols-12 items-start gap-5">
        <StaggerItem className="col-span-12 xl:order-2 xl:col-span-4 xl:self-stretch">
          <Side item={item} />
        </StaggerItem>

        <div className="col-span-12 flex min-w-0 flex-col gap-5 xl:order-1 xl:col-span-8">
          <Panel>
            <PanelHeader label="Task" icon={<ListChecks className="size-4" />} />
            {item.body ? (
              <Markdown>{item.body}</Markdown>
            ) : (
              <p className="text-sm text-muted-foreground">No description. Open the links or the file.</p>
            )}
          </Panel>

          {item.hint && (
            <StaggerItem>
              <Folded label="Hint" body={item.hint} icon={<Lightbulb className="size-4" />} />
            </StaggerItem>
          )}
          {item.check && (
            <StaggerItem>
              <Folded label="Check" body={item.check} warning="Open after you have done the work." icon={<ListChecks className="size-4" />} />
            </StaggerItem>
          )}
          {item.template && !item.file_exists && (
            <StaggerItem>
              <Folded label="Template" warning="Written to the file on Start" icon={<FileCode className="size-4" />}>
                <pre className="overflow-x-auto rounded-r-lg border-l-2 border-ocean bg-paper px-4 py-3 font-mono text-[0.8125rem] leading-relaxed">
                  {item.template}
                </pre>
              </Folded>
            </StaggerItem>
          )}

          <StaggerItem>
            <nav aria-label="Neighbouring items" className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Neighbour item={item.prev} label="Previous" align="left" />
              <Neighbour item={item.next} label="Next" align="right" />
            </nav>
          </StaggerItem>
        </div>
      </Stagger>
    </>
  );
}

export function ItemView() {
  const params = useSearchParams();
  const id = params.get("id") ?? "";
  const item = useWorkItem(id);

  if (!id) {
    return (
      <>
        <PageHeader back={fallback} title="No item" />
        <Notice title="No item was given in the address.">
          <p>Pick one from the work list.</p>
          <Link href="/work/" className={cn(outlineButton, "mt-3")}>
            Open Work
          </Link>
        </Notice>
      </>
    );
  }
  if (item.isLoading) {
    return (
      <>
        <PageHeader back={fallback} title={id} />
        <LoadingBlock rows={6} />
      </>
    );
  }
  if (item.error || !item.data) {
    return (
      <>
        <PageHeader back={fallback} title={id} />
        <ErrorState error={item.error} retry={() => item.refetch()} />
      </>
    );
  }
  return <Detail item={item.data} />;
}
