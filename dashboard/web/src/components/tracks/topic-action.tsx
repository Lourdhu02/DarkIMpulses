import Link from "next/link";
import { cn } from "@/lib/utils";
import { fmtDateTime, quizHref } from "@/lib/format";
import type { TopicView } from "@/lib/types";

export const isLocked = (lockedUntil: string | null | undefined) =>
  !!lockedUntil && new Date(lockedUntil).getTime() > Date.now();

export const fmtScore = (score: number | null | undefined) =>
  score === null || score === undefined ? "—" : `${Math.round(score * 10) / 10}%`;

export const linkButton =
  "inline-flex h-9 items-center justify-center whitespace-nowrap border px-4 text-sm font-medium transition-colors";

export function TopicAction({ topic, className }: { topic: TopicView; className?: string }) {
  if (isLocked(topic.locked_until)) {
    return (
      <span
        aria-disabled="true"
        className={cn(linkButton, "cursor-not-allowed border-dashed border-[var(--ash)] text-muted-foreground", className)}
      >
        Locked until {fmtDateTime(topic.locked_until as string)}
      </span>
    );
  }
  const label =
    topic.status === "recheck_due" ? "Re-check" : topic.status === "passed" ? "Retake" : "Take quiz";
  const solid = topic.status !== "passed";
  return (
    <Link
      href={quizHref(topic.topic)}
      aria-label={`${label}: ${topic.title}`}
      className={cn(
        linkButton,
        solid
          ? "border-foreground bg-foreground text-background hover:bg-[var(--charcoal)]"
          : "border-foreground text-foreground hover:bg-[var(--paper)]",
        className,
      )}
    >
      {label}
    </Link>
  );
}
