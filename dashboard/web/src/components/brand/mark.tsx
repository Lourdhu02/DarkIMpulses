import { cn } from "@/lib/utils";

export function Mark({ className, size = 28 }: { className?: string; size?: number }) {
  return (
    <svg
      aria-hidden
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={cn("shrink-0", className)}
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect width="64" height="64" fill="currentColor" />
      <path d="M6 40h12V16h8v32h8V24h8v16h16" fill="none" stroke="var(--background)" strokeWidth="4" />
    </svg>
  );
}
