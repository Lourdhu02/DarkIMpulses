import { cn } from "@/lib/utils";

const R = 46;
const C = 2 * Math.PI * R;

export function FocusRing({
  value,
  label,
  muted,
  tone = "ocean",
  className,
  children,
}: {
  value: number;
  label: string;
  muted?: boolean;
  tone?: "ocean" | "cherry";
  className?: string;
  children?: React.ReactNode;
}) {
  const pct = Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
  const stroke = muted ? "var(--ash)" : tone === "cherry" ? "var(--cherry)" : "var(--ocean)";
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct * 100)}
      className={cn("relative aspect-square w-full", className)}
    >
      <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden>
        <circle cx="50" cy="50" r={R} fill="none" stroke="var(--mist)" strokeWidth={5} />
        <circle
          cx="50"
          cy="50"
          r={R}
          fill="none"
          stroke={stroke}
          strokeWidth={5}
          strokeLinecap="round"
          strokeDasharray={`${pct * C} ${C}`}
          opacity={pct > 0 ? 1 : 0}
          className="transition-[stroke-dasharray,stroke] duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-[12%] flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}
