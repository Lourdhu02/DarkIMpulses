import Link from "next/link";
import { Lock } from "lucide-react";
import { cn } from "@/lib/utils";
import { fmtDateTime, quizHref } from "@/lib/format";
import type { TopicView } from "@/lib/types";

export const isLocked = (lockedUntil: string | null | undefined) =>
  !!lockedUntil && new Date(lockedUntil).getTime() > Date.now();

export const fmtScore = (score: number | null | undefined) =>
  score === null || score === undefined ? "—" : `${Math.round(score * 10) / 10}%`;

export const linkButton =
  "inline-flex h-9 items-center justify-center gap-2 whitespace-nowrap rounded-lg border px-4 text-sm font-medium transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.97]";

const small = "h-8 px-3 text-xs";

export function TopicAction({
  topic,
  className,
  size = "md",
  compact,
}: {
  topic: TopicView;
  className?: string;
  size?: "sm" | "md";
  compact?: boolean;
}) {
  if (isLocked(topic.locked_until)) {
    const until = fmtDateTime(topic.locked_until as string);
    return (
      <span
        aria-disabled="true"
        title={compact ? `Locked until ${until}` : undefined}
        className={cn(
          linkButton,
          size === "sm" && small,
          "cursor-not-allowed border-dashed border-ash bg-card text-muted-foreground active:scale-100",
          className,
        )}
      >
        <Lock className="size-3.5" aria-hidden />
        {compact ? (
          <>
            Locked<span className="sr-only"> until {until}</span>
          </>
        ) : (
          `Locked until ${until}`
        )}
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
        size === "sm" && small,
        solid
          ? "border-foreground bg-foreground text-background hover:border-charcoal hover:bg-charcoal"
          : "border-input bg-card text-foreground hover:border-foreground",
        className,
      )}
    >
      {label}
    </Link>
  );
}
