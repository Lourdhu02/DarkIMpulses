"use client";

import { useMemo, useState } from "react";
import { Check, Copy, Play, RotateCcw, SkipForward } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useMotivationAction, useUpNext, useWorkAction } from "@/lib/queries";
import { trackName } from "@/lib/format";
import type { WorkItemDetail, WorkSlim } from "@/lib/types";
import { cn } from "@/lib/utils";
import { buttonClass } from "@/components/kit";
import { failMessage, outlineButton, solidButton, useStartItem } from "@/components/work/work-shared";

const dialogContent = "gap-5 rounded-2xl border border-border p-6 shadow-pop ring-0 sm:max-w-md";
const dialogTitle = "text-lg font-semibold leading-tight tracking-[-0.01em]";
const dialogFooter = "mx-0 mb-0 gap-2 rounded-none border-t-0 bg-transparent p-0 pt-1";
const radio = "border-input shadow-none data-checked:border-foreground data-checked:bg-foreground";
const option =
  "flex h-9 min-w-20 cursor-pointer items-center gap-2 rounded-lg border border-input bg-card px-3 text-sm font-medium transition-colors hover:border-foreground has-[[data-state=checked]]:border-foreground has-[[data-state=checked]]:bg-paper";
const field = "h-10 border-input bg-card shadow-none focus-visible:border-ocean";
const selectTrigger = "w-full min-w-0 border-input bg-card px-3 shadow-none focus-visible:border-ocean data-[size=default]:h-10";
const selectContent = "rounded-xl border border-border shadow-lift ring-0";
const NO_PLAN = "__none__";

function YesNo({ id, label, value, onChange }: { id: string; label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="label-caps mb-2">{label}</legend>
      <RadioGroup value={value ? "yes" : "no"} onValueChange={(v) => onChange(v === "yes")} className="flex gap-2">
        <Label htmlFor={`${id}-yes`} className={option}>
          <RadioGroupItem value="yes" id={`${id}-yes`} className={radio} />
          Yes
        </Label>
        <Label htmlFor={`${id}-no`} className={option}>
          <RadioGroupItem value="no" id={`${id}-no`} className={radio} />
          No
        </Label>
      </RadioGroup>
    </fieldset>
  );
}

export function ItemActions({ item }: { item: WorkItemDetail }) {
  const action = useWorkAction();
  const motivation = useMotivationAction();
  const upNext = useUpNext();
  const { start, pending: starting } = useStartItem();
  const [doneOpen, setDoneOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [assisted, setAssisted] = useState(false);
  const [passed, setPassed] = useState(true);
  const [note, setNote] = useState("");
  const [planItem, setPlanItem] = useState(item.next?.id ?? "");
  const [planTime, setPlanTime] = useState("");
  const [copied, setCopied] = useState(false);

  const planOptions = useMemo(() => {
    const seen = new Set<string>([item.id]);
    const out: WorkSlim[] = [];
    for (const it of [item.next, ...(upNext.data?.items ?? []), upNext.data?.floor]) {
      if (!it || seen.has(it.id)) continue;
      seen.add(it.id);
      out.push(it);
    }
    return out;
  }, [item.id, item.next, upNext.data]);

  const review = item.status === "done" || item.status === "review_due";
  const busy = action.isPending || starting;

  const copyPath = async () => {
    try {
      await navigator.clipboard.writeText(item.file);
      setCopied(true);
      toast.success("Path copied");
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Could not copy the path");
    }
  };

  const markDone = () =>
    action.mutate(
      { action: "done", body: { id: item.id, assisted, passed: review ? passed : true, note: note.trim() || undefined } },
      {
        onSuccess: (data) => {
          setDoneOpen(false);
          setNote("");
          const next = data.item.next_review;
          if (!review) toast.success(next ? `Done. Review in 1 day` : "Done");
          else if (data.item.retired) toast.success("Review passed. This item is retired");
          else toast.success(passed ? `Review passed. Next in step ${data.item.step}` : "Review failed. Back to 1 day");
          if (planItem) {
            const planned = planOptions.find((p) => p.id === planItem);
            motivation.mutate(
              { action: "plan", body: { item: planItem, time: planTime || undefined } },
              {
                onSuccess: () =>
                  toast.success(`Planned for tomorrow: ${planned?.title ?? planItem}${planTime ? ` at ${planTime}` : ""}`),
                onError: (err) => toast.error(failMessage(err)),
              },
            );
          }
        },
        onError: (err) => toast.error(failMessage(err)),
      },
    );

  const setStatus = (status: "not_started" | "skipped") =>
    action.mutate(
      { action: "status", body: { id: item.id, status } },
      {
        onSuccess: () => {
          setResetOpen(false);
          toast.success(status === "skipped" ? "Skipped" : "Reset to not started");
        },
        onError: (err) => toast.error(failMessage(err)),
      },
    );

  const showStart = item.status === "not_started" || (!!item.file && !item.file_exists);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        {showStart && (
          <button type="button" disabled={busy} onClick={() => start(item.id, item.title)} className={cn(solidButton, "flex-1")}>
            <Play aria-hidden className="size-4" />
            Start
          </button>
        )}
        {item.status !== "skipped" && (
          <button
            type="button"
            disabled={busy}
            onClick={() => setDoneOpen(true)}
            className={cn(showStart ? outlineButton : solidButton, "flex-1")}
          >
            <Check aria-hidden className="size-4" />
            {review ? "Review done" : "Done"}
          </button>
        )}
        {item.status !== "skipped" && item.status !== "done" && (
          <button type="button" disabled={busy} onClick={() => setStatus("skipped")} className={cn(outlineButton, "flex-1")}>
            <SkipForward aria-hidden className="size-4" />
            Skip
          </button>
        )}
        {item.status !== "not_started" && (
          <button
            type="button"
            disabled={busy}
            onClick={() => setResetOpen(true)}
            className={cn(outlineButton, "flex-1 border-border text-muted-foreground hover:border-cherry-line hover:text-cherry-deep")}
          >
            <RotateCcw aria-hidden className="size-4" />
            Reset
          </button>
        )}
      </div>

      {item.file && (
        <div className="flex flex-col gap-2">
          <div className="label-caps">File</div>
          <div className="flex items-start gap-2 rounded-lg bg-paper p-2.5">
            <code className="min-w-0 flex-1 self-center break-all font-mono text-xs leading-relaxed">{item.file}</code>
            <button
              type="button"
              onClick={copyPath}
              aria-label={copied ? "Path copied" : "Copy path"}
              title={copied ? "Copied" : "Copy path"}
              className={cn(
                "grid size-7 shrink-0 place-items-center rounded-md border bg-card transition-[border-color,color,transform] duration-150 active:scale-[0.94]",
                copied ? "border-ocean-line text-ocean-deep" : "border-border text-muted-foreground hover:border-foreground hover:text-foreground",
              )}
            >
              {copied ? <Check aria-hidden className="size-3.5" /> : <Copy aria-hidden className="size-3.5" />}
            </button>
          </div>
          {!item.file_exists && <p className="text-xs text-muted-foreground">Not created yet. Start creates it from the template.</p>}
        </div>
      )}

      <Dialog open={doneOpen} onOpenChange={setDoneOpen}>
        <DialogContent className={dialogContent}>
          <DialogHeader>
            <DialogTitle className={dialogTitle}>{review ? "Record this review" : "Mark as done"}</DialogTitle>
            <DialogDescription>
              {review
                ? "A pass moves the next review further out; a fail brings it back to 1 day."
                : "Done is your word. The first review is due in 1 day."}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-5">
            <div className="flex flex-wrap gap-x-8 gap-y-5">
              <YesNo id="assisted" label="Assisted?" value={assisted} onChange={setAssisted} />
              {review && <YesNo id="passed" label="Passed?" value={passed} onChange={setPassed} />}
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="done-note" className="label-caps">
                Reflection <span className="font-normal normal-case tracking-normal">(optional)</span>
              </Label>
              <Textarea
                id="done-note"
                value={note}
                maxLength={500}
                onChange={(e) => setNote(e.target.value)}
                placeholder="What was hard, what next time?"
                className="min-h-24 border-input bg-card shadow-none focus-visible:border-ocean"
              />
            </div>
            <fieldset className="rounded-xl border border-border bg-paper/60 p-4">
              <legend className="label-caps px-1.5">Plan tomorrow</legend>
              <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
                <div className="flex min-w-0 flex-col gap-1.5">
                  <Label htmlFor="plan-item" className="text-xs text-muted-foreground">
                    First item
                  </Label>
                  <Select value={planItem || NO_PLAN} onValueChange={(v) => setPlanItem(v === NO_PLAN ? "" : v)}>
                    <SelectTrigger id="plan-item" className={selectTrigger}>
                      <SelectValue placeholder="No plan" />
                    </SelectTrigger>
                    <SelectContent className={selectContent}>
                      <SelectItem value={NO_PLAN} className="">
                        No plan
                      </SelectItem>
                      {planOptions.map((p) => (
                        <SelectItem key={p.id} value={p.id} className="">
                          <span className="font-mono text-xs text-muted-foreground">{trackName(p.track)}</span>
                          {p.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex w-28 flex-col gap-1.5">
                  <Label htmlFor="plan-time" className="text-xs text-muted-foreground">
                    Time
                  </Label>
                  <Input
                    id="plan-time"
                    type="time"
                    value={planTime}
                    disabled={!planItem}
                    onChange={(e) => setPlanTime(e.target.value)}
                    className={field}
                  />
                </div>
              </div>
            </fieldset>
          </div>
          <DialogFooter className={dialogFooter}>
            <DialogClose asChild>
              <button type="button" className={outlineButton}>
                Cancel
              </button>
            </DialogClose>
            <button type="button" disabled={action.isPending} onClick={markDone} className={solidButton}>
              {review ? "Save review" : "Mark done"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={resetOpen} onOpenChange={setResetOpen}>
        <DialogContent className={dialogContent}>
          <DialogHeader>
            <DialogTitle className={dialogTitle}>Reset this item?</DialogTitle>
            <DialogDescription>
              Status goes back to not started and the review schedule is cleared. The file on disk is kept.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className={dialogFooter}>
            <DialogClose asChild>
              <button type="button" className={outlineButton}>
                Keep
              </button>
            </DialogClose>
            <button type="button" disabled={action.isPending} onClick={() => setStatus("not_started")} className={buttonClass("cherry", "md", "h-9")}>
              Reset
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
