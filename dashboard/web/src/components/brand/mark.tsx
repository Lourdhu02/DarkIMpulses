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
      <rect width="64" height="64" rx="15" fill="currentColor" />
      <path d="M8 40h10V18h8v28h8V26h8v14h14" fill="none" stroke="var(--card)" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx="54" cy="16" r="5" fill="var(--cherry)" />
    </svg>
  );
}
