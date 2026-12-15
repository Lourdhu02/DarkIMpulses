"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useWorkAction } from "@/lib/queries";
import { WORK_STATUS_LABEL, itemHref } from "@/lib/format";
import type { WorkStatus } from "@/lib/types";

export const WORK_GLYPH: Record<WorkStatus, string> = {
  done: "■",
  review_due: "◩",
  in_progress: "◧",
  not_started: "□",
  skipped: "–",
};

export const WORK_STATUSES: WorkStatus[] = ["not_started", "in_progress", "done", "review_due", "skipped"];

export const linkButton =
  "inline-flex h-9 items-center justify-center gap-2 whitespace-nowrap rounded-lg border px-4 text-sm font-medium transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50";
export const solidButton = cn(linkButton, "border-foreground bg-foreground text-background hover:border-charcoal hover:bg-charcoal");
export const outlineButton = cn(linkButton, "border-input bg-card text-foreground hover:border-foreground");
export const smallSolid = cn(solidButton, "h-8 px-3 text-xs");
export const smallOutline = cn(outlineButton, "h-8 px-3 text-xs");

export const failMessage = (err: unknown) => (err instanceof Error ? err.message : "Request failed");

export function WorkStatusMark({ status, className }: { status: WorkStatus; className?: string }) {
  const tone =
    status === "done"
      ? "text-ocean-deep"
      : status === "review_due"
        ? "text-cherry-deep"
        : status === "in_progress"
          ? "text-foreground"
          : "text-muted-foreground";
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap", tone, className)}>
      <span aria-hidden className="font-mono text-[0.8rem] leading-none">
        {WORK_GLYPH[status] ?? "□"}
      </span>
      {WORK_STATUS_LABEL[status] ?? status}
    </span>
  );
}

export function useStartItem() {
  const router = useRouter();
  const action = useWorkAction();
  const start = (id: string, title: string) =>
    action.mutate(
      { action: "start", body: { id } },
      {
        onSuccess: (data) => {
          toast.success(data.created ? `Started ${title}, file created` : `Started ${title}`);
          router.push(itemHref(id));
        },
        onError: (err) => toast.error(failMessage(err)),
      },
    );
  return { start, pending: action.isPending, variables: action.variables };
}

export function StartOrOpen({
  id,
  title,
  status,
  small,
  className,
}: {
  id: string;
  title: string;
  status: WorkStatus;
  small?: boolean;
  className?: string;
}) {
  const { start, pending, variables } = useStartItem();
  const busy = pending && variables?.body.id === id;
  if (status === "not_started") {
    return (
      <button
        type="button"
        onClick={() => start(id, title)}
        disabled={busy}
        aria-label={`Start ${title}`}
        className={cn(small ? smallSolid : solidButton, className)}
      >
        Start
      </button>
    );
  }
  return (
    <Link href={itemHref(id)} aria-label={`Open ${title}`} className={cn(small ? smallOutline : outlineButton, className)}>
      Open
    </Link>
  );
}

export function metaLine(parts: (string | number | null | undefined | false)[]) {
  return parts.filter((p) => p !== "" && p !== null && p !== undefined && p !== false).join(" · ");
}
