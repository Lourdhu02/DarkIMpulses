"use client";

import { useMemo, useState } from "react";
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
import { failMessage, outlineButton, solidButton, useStartItem } from "@/components/work/work-shared";

const dialogContent = "rounded-none border border-foreground p-6 shadow-none ring-0";
const dialogFooter = "mx-0 mb-0 gap-2 rounded-none border-t-0 bg-transparent p-0 pt-2";
const radio = "rounded-none border-foreground shadow-none data-checked:bg-foreground";
const field = "h-9 rounded-none border-foreground shadow-none";
const selectTrigger = "h-9 w-full rounded-none border-foreground px-3 shadow-none";
const selectContent = "rounded-none border border-foreground shadow-none ring-0";
const NO_PLAN = "__none__";

function YesNo({ id, label, value, onChange }: { id: string; label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="label-caps mb-2">{label}</legend>
      <RadioGroup value={value ? "yes" : "no"} onValueChange={(v) => onChange(v === "yes")} className="flex gap-6">
        <div className="flex items-center gap-2">
          <RadioGroupItem value="yes" id={`${id}-yes`} className={radio} />
          <Label htmlFor={`${id}-yes`} className="text-sm">
            Yes
          </Label>
        </div>
        <div className="flex items-center gap-2">
          <RadioGroupItem value="no" id={`${id}-no`} className={radio} />
          <Label htmlFor={`${id}-no`} className="text-sm">
            No
          </Label>
        </div>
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
    <div className="flex flex-col gap-5">
      {item.file && (
        <div className="flex flex-col gap-2">
          <div className="label-caps">File</div>
          <div className="flex flex-wrap items-center gap-3">
            <code className="break-all bg-[var(--paper)] px-2 py-1 font-mono text-xs">{item.file}</code>
            <button type="button" onClick={copyPath} className="text-xs font-medium underline underline-offset-4 hover:text-[var(--graphite)]">
              {copied ? "Copied" : "Copy path"}
            </button>
            {!item.file_exists && <span className="text-xs text-muted-foreground">Not created yet. Start creates it from the template.</span>}
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {showStart && (
          <button type="button" disabled={busy} onClick={() => start(item.id, item.title)} className={solidButton}>
            Start
          </button>
        )}
        {item.status !== "skipped" && (
          <button type="button" disabled={busy} onClick={() => setDoneOpen(true)} className={showStart ? outlineButton : solidButton}>
            {review ? "Review done" : "Done"}
          </button>
        )}
        {item.status !== "skipped" && item.status !== "done" && (
          <button type="button" disabled={busy} onClick={() => setStatus("skipped")} className={outlineButton}>
            Skip
          </button>
        )}
        {item.status !== "not_started" && (
          <button
            type="button"
            disabled={busy}
            onClick={() => setResetOpen(true)}
            className={cn(outlineButton, "border-[var(--ash)] text-muted-foreground hover:text-foreground")}
          >
            Reset
          </button>
        )}
      </div>

      <Dialog open={doneOpen} onOpenChange={setDoneOpen}>
        <DialogContent className={dialogContent}>
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold tracking-[-0.01em]">{review ? "Record this review" : "Mark as done"}</DialogTitle>
            <DialogDescription>
              {review
                ? "A pass moves the next review further out; a fail brings it back to 1 day."
                : "Done is your word. The first review is due in 1 day."}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-6 py-2">
            <YesNo id="assisted" label="Assisted?" value={assisted} onChange={setAssisted} />
            {review && <YesNo id="passed" label="Passed?" value={passed} onChange={setPassed} />}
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
                className="min-h-24 rounded-none border-foreground shadow-none"
              />
            </div>
            <fieldset className="flex flex-col gap-3">
              <legend className="label-caps mb-2">Plan tomorrow</legend>
              <div className="grid grid-cols-[1fr_auto] gap-3">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="plan-item" className="text-xs text-muted-foreground">
                    First item
                  </Label>
                  <Select value={planItem || NO_PLAN} onValueChange={(v) => setPlanItem(v === NO_PLAN ? "" : v)}>
                    <SelectTrigger id="plan-item" className={selectTrigger}>
                      <SelectValue placeholder="No plan" />
                    </SelectTrigger>
                    <SelectContent className={selectContent}>
                      <SelectItem value={NO_PLAN} className="rounded-none">
                        No plan
                      </SelectItem>
                      {planOptions.map((p) => (
                        <SelectItem key={p.id} value={p.id} className="rounded-none">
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
            <DialogTitle className="text-lg font-semibold tracking-[-0.01em]">Reset this item?</DialogTitle>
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
            <button type="button" disabled={action.isPending} onClick={() => setStatus("not_started")} className={solidButton}>
              Reset
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
