"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { ErrorState, KeyValue, LoadingBlock, Notice, PageHeader, Section, Tag } from "@/components/swiss";
import { Markdown } from "@/components/swiss/markdown";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { useWorkAction, useWorkItem } from "@/lib/queries";
import { WORK_TYPE_LABEL, fmtDate, fmtMinutes, itemHref, pad, quizHref, trackName, workHref } from "@/lib/format";
import type { WorkItemDetail, WorkSlim } from "@/lib/types";
import { WorkStatusMark, failMessage, metaLine } from "@/components/work/work-shared";
import { ItemActions } from "./item-actions";
import { Folded } from "./folded";

const fallback = { href: "/work/", label: "Work" };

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
        className="rounded-none border-foreground data-checked:bg-foreground"
      />
      <Label htmlFor="leetcode" className="text-sm font-medium">
        Submitted
      </Label>
    </span>
  );
}

function Neighbour({ item, label, align }: { item: WorkSlim | null; label: string; align: "left" | "right" }) {
  if (!item) return <span />;
  return (
    <Link
      href={itemHref(item.id)}
      className={`flex min-w-0 flex-col gap-1 hover:underline hover:underline-offset-4 ${align === "right" ? "items-end text-right" : ""}`}
    >
      <span className="label-caps">{label}</span>
      <span className="truncate text-sm font-medium">
        {align === "left" && "← "}
        {pad(item.order)} {item.title}
        {align === "right" && " →"}
      </span>
    </Link>
  );
}

function Detail({ item }: { item: WorkItemDetail }) {
  const back = { href: workHref(item.track), label: trackName(item.track) };
  const hasLeetCode = item.type === "problem" || item.leetcode || item.links.some((l) => /leetcode\.com/i.test(l.url));
  return (
    <>
      <PageHeader
        index={2}
        back={back}
        title={item.title}
        description={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="label-caps text-foreground">
              {trackName(item.track)} · {item.phase_title}
            </span>
            <Tag>{WORK_TYPE_LABEL[item.type] ?? item.type}</Tag>
            <span>
              {metaLine([
                item.difficulty,
                item.minutes ? `${item.minutes} min` : null,
                item.step ? `step ${item.step}` : null,
                item.next_review ? `next review ${fmtDate(item.next_review)}` : null,
              ])}
            </span>
          </span>
        }
      />

      <div className="grid grid-cols-12 gap-x-6 gap-y-16">
        <div className="col-span-12 flex flex-col gap-10 lg:col-span-4">
          <Section label="Status" title={item.retired ? "Retired after the 60-day review" : undefined}>
            <KeyValue
              items={[
                ["Status", <WorkStatusMark key="s" status={item.status} />],
                ["First done", item.first_done ? fmtDate(item.first_done) : "—"],
                ["Last review", item.last_review ? fmtDate(item.last_review) : "—"],
                ["Next review", item.next_review ? fmtDate(item.next_review) : "—"],
                ["Step", item.step ? `${item.step} of 6` : "—"],
                ["Assisted", item.assisted === null ? "—" : item.assisted ? "Yes" : "No"],
                ["Minutes spent", item.minutes_spent ? fmtMinutes(item.minutes_spent) : "—"],
                ...(hasLeetCode ? [["LeetCode", <LeetCodeTick key="lc" item={item} />] as [string, React.ReactNode]] : []),
              ]}
            />
            {item.note && (
              <div className="mt-6 border-l-2 border-foreground pl-4 text-sm text-muted-foreground">
                <div className="label-caps mb-1">Note</div>
                <p className="whitespace-pre-wrap">{item.note}</p>
              </div>
            )}
          </Section>

          <Section label="Actions">
            <ItemActions item={item} />
          </Section>

          {item.links.length > 0 && (
            <Section label="Links">
              <ul className="flex flex-col">
                {item.links.map((l) => (
                  <li key={l.url} className="border-b border-border py-2.5 text-sm">
                    <a
                      href={l.url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-baseline justify-between gap-4 hover:underline hover:underline-offset-4"
                    >
                      <span className="font-medium">{l.label || l.url}</span>
                      <span className="truncate font-mono text-xs text-muted-foreground">{l.url.replace(/^https?:\/\//, "")}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </Section>
          )}

          {item.quiz && (
            <Section label="Quiz">
              <Link href={quizHref(item.quiz)} className="text-sm font-medium underline underline-offset-4 hover:text-[var(--graphite)]">
                Take the phase quiz →
              </Link>
            </Section>
          )}
        </div>

        <div className="col-span-12 flex flex-col gap-10 lg:col-span-8">
          <Section label="Task">
            {item.body ? (
              <Markdown>{item.body}</Markdown>
            ) : (
              <p className="text-sm text-muted-foreground">No description. Open the links or the file.</p>
            )}
          </Section>

          {(item.hint || item.check) && (
            <div className="flex flex-col">
              {item.hint && <Folded label="Hint" body={item.hint} />}
              {item.check && <Folded label="Check" body={item.check} warning="Open after you have done the work." />}
            </div>
          )}

          {item.template && !item.file_exists && (
            <Section label="Template" title="Written to the file on Start">
              <pre className="overflow-x-auto border-l-2 border-foreground bg-[var(--paper)] px-4 py-3 font-mono text-[0.8125rem]">
                {item.template}
              </pre>
            </Section>
          )}

          <nav aria-label="Neighbouring items" className="grid grid-cols-2 gap-6 border-t border-foreground pt-4">
            <Neighbour item={item.prev} label="Previous" align="left" />
            <Neighbour item={item.next} label="Next" align="right" />
          </nav>
        </div>
      </div>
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
        <PageHeader index={2} back={fallback} title="No item" />
        <Notice title="No item was given in the address.">Pick one from the work list.</Notice>
      </>
    );
  }
  if (item.isLoading) {
    return (
      <>
        <PageHeader index={2} back={fallback} title={id} />
        <LoadingBlock rows={6} />
      </>
    );
  }
  if (item.error || !item.data) {
    return (
      <>
        <PageHeader index={2} back={fallback} title={id} />
        <ErrorState error={item.error} retry={() => item.refetch()} />
      </>
    );
  }
  return <Detail item={item.data} />;
}
