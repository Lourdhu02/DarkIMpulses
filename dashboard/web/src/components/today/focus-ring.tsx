import { cn } from "@/lib/utils";

const PATH = "M 50 1.5 H 98.5 V 98.5 H 1.5 V 1.5 Z";

export function FocusRing({
  value,
  label,
  muted,
  className,
  children,
}: {
  value: number;
  label: string;
  muted?: boolean;
  className?: string;
  children?: React.ReactNode;
}) {
  const pct = Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct * 100)}
      className={cn("relative aspect-square w-full", className)}
    >
      <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" aria-hidden>
        <path d={PATH} fill="none" stroke="var(--mist)" strokeWidth={3} />
        <path
          d={PATH}
          fill="none"
          stroke={muted ? "var(--ash)" : "currentColor"}
          strokeWidth={3}
          pathLength={1}
          strokeDasharray={`${pct} 1`}
          className="transition-[stroke-dasharray] duration-500"
        />
      </svg>
      <div className="absolute inset-[7%] flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}
