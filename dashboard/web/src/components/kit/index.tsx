"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { animate, motion, useInView, useReducedMotion, type HTMLMotionProps } from "motion/react";
import { cn } from "@/lib/utils";

export const EASE = [0.22, 1, 0.36, 1] as const;

export type Tone = "neutral" | "ocean" | "cherry" | "ink";

export function Reveal({
  children,
  delay = 0,
  y = 14,
  className,
  ...rest
}: { children: React.ReactNode; delay?: number; y?: number; className?: string } & Omit<HTMLMotionProps<"div">, "children">) {
  return (
    <motion.div
      initial={{ opacity: 0, y }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: EASE, delay }}
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

const container = {
  hidden: {},
  show: (gap: number) => ({ transition: { staggerChildren: gap, delayChildren: 0.04 } }),
};

const child = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE } },
};

export function Stagger({
  children,
  className,
  gap = 0.06,
  ...rest
}: { children: React.ReactNode; className?: string; gap?: number } & Omit<HTMLMotionProps<"div">, "children">) {
  return (
    <motion.div variants={container} custom={gap} initial="hidden" animate="show" className={className} {...rest}>
      {children}
    </motion.div>
  );
}

export function StaggerItem({
  children,
  className,
  ...rest
}: { children: React.ReactNode; className?: string } & Omit<HTMLMotionProps<"div">, "children">) {
  return (
    <motion.div variants={child} className={className} {...rest}>
      {children}
    </motion.div>
  );
}

const PANEL_TONE: Record<Tone, string> = {
  neutral: "surface",
  ocean: "rounded-xl border border-ocean-line bg-ocean-soft",
  cherry: "rounded-xl border border-cherry-line bg-cherry-soft",
  ink: "rounded-xl border border-ink bg-ink text-background",
};

export function Panel({
  children,
  className,
  tone = "neutral",
  interactive,
  href,
  pad = true,
  innerClassName,
  ...rest
}: {
  children: React.ReactNode;
  className?: string;
  tone?: Tone;
  interactive?: boolean;
  href?: string;
  pad?: boolean;
  innerClassName?: string;
} & Omit<HTMLMotionProps<"div">, "children">) {
  const look = cn("relative min-w-0", PANEL_TONE[tone], pad && "p-5 sm:p-6", (interactive || href) && "lift");
  if (href) {
    return (
      <motion.div variants={child} className={cn("flex min-w-0 flex-col", className)} {...rest}>
        <Link href={href} className={cn(look, "block flex-1 focus-visible:outline-2", innerClassName)}>
          {children}
        </Link>
      </motion.div>
    );
  }
  return (
    <motion.div variants={child} className={cn(look, className, innerClassName)} {...rest}>
      {children}
    </motion.div>
  );
}

export function PanelHeader({
  label,
  title,
  actions,
  icon,
  className,
}: {
  label: string;
  title?: React.ReactNode;
  actions?: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-5 flex items-center justify-between gap-4", className)}>
      <div className="flex min-w-0 items-center gap-2.5">
        {icon && <span className="grid size-7 shrink-0 place-items-center rounded-md bg-paper text-foreground">{icon}</span>}
        <div className="flex min-w-0 items-baseline gap-3">
          <h2 className="label-caps text-foreground">{label}</h2>
          {title && <span className="truncate text-sm text-muted-foreground">{title}</span>}
        </div>
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}

export function CountUp({
  value,
  decimals = 0,
  duration = 0.9,
  className,
  prefix = "",
  suffix = "",
}: {
  value: number;
  decimals?: number;
  duration?: number;
  className?: string;
  prefix?: string;
  suffix?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const from = useRef(0);
  const reduce = useReducedMotion();

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const shown = (n: number) => `${prefix}${n.toFixed(decimals)}${suffix}`;
    if (reduce) {
      node.textContent = shown(value);
      from.current = value;
      return;
    }
    const controls = animate(from.current, value, {
      duration,
      ease: EASE,
      onUpdate: (n) => {
        node.textContent = shown(n);
      },
    });
    from.current = value;
    return () => controls.stop();
  }, [value, decimals, duration, prefix, suffix, reduce]);

  return (
    <span ref={ref} className={cn("tabular-nums", className)}>
      {`${prefix}${value.toFixed(decimals)}${suffix}`}
    </span>
  );
}

const STROKE: Record<Tone, string> = {
  neutral: "var(--ink)",
  ink: "var(--ink)",
  ocean: "var(--ocean)",
  cherry: "var(--cherry)",
};

export function Ring({
  value,
  max = 100,
  size = 120,
  stroke = 10,
  tone = "ocean",
  track = "var(--mist)",
  children,
  className,
  label,
}: {
  value: number;
  max?: number;
  size?: number;
  stroke?: number;
  tone?: Tone;
  track?: string;
  children?: React.ReactNode;
  className?: string;
  label?: string;
}) {
  const r = (size - stroke) / 2;
  const pct = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.round(Math.min(value, max))}
      className={cn("relative grid shrink-0 place-items-center", className)}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={STROKE[tone]}
          strokeWidth={stroke}
          strokeLinecap="round"
          initial={{ pathLength: 0, opacity: 0 }}
          animate={{ pathLength: pct, opacity: pct > 0 ? 1 : 0 }}
          transition={{ duration: 1.1, ease: EASE, opacity: { duration: 0.2 } }}
        />
      </svg>
      {children && <div className="absolute inset-0 grid place-items-center text-center">{children}</div>}
    </div>
  );
}

const FILL: Record<Tone, string> = {
  neutral: "bg-foreground",
  ink: "bg-foreground",
  ocean: "bg-ocean",
  cherry: "bg-cherry",
};

export function Bar({
  value,
  max = 100,
  tone = "ocean",
  className,
  thick,
  label,
}: {
  value: number;
  max?: number;
  tone?: Tone;
  className?: string;
  thick?: boolean;
  label?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref, { once: true });
  const pct = max > 0 ? Math.min(100, Math.max(0, (100 * value) / max)) : 0;
  return (
    <div
      ref={ref}
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.round(Math.min(value, max))}
      className={cn("relative w-full overflow-hidden rounded-full bg-mist", thick ? "h-2.5" : "h-1.5", className)}
    >
      <motion.div
        className={cn("absolute inset-y-0 left-0 rounded-full", FILL[tone])}
        initial={{ width: 0 }}
        animate={{ width: seen ? `${pct}%` : 0 }}
        transition={{ duration: 0.9, ease: EASE }}
      />
    </div>
  );
}

const CHIP: Record<Tone, string> = {
  neutral: "border-border bg-card text-foreground",
  ink: "border-ink bg-ink text-background",
  ocean: "border-ocean-line bg-ocean-soft text-ocean-deep",
  cherry: "border-cherry-line bg-cherry-soft text-cherry-deep",
};

export function Chip({
  children,
  tone = "neutral",
  icon,
  className,
  title,
}: {
  children: React.ReactNode;
  tone?: Tone;
  icon?: React.ReactNode;
  className?: string;
  title?: string;
}) {
  return (
    <span
      title={title}
      className={cn(
        "inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-xs font-medium tabular-nums",
        CHIP[tone],
        className,
      )}
    >
      {icon}
      {children}
    </span>
  );
}

const BUTTON = {
  solid: "bg-foreground text-background hover:bg-charcoal",
  ocean: "bg-ocean text-white hover:bg-ocean-deep",
  cherry: "bg-cherry text-white hover:bg-cherry-deep",
  outline: "border border-input bg-card text-foreground hover:border-foreground",
  ghost: "text-muted-foreground hover:bg-paper hover:text-foreground",
} as const;

const BUTTON_SIZE = { sm: "h-8 px-3 text-xs", md: "h-10 px-4 text-sm", lg: "h-12 px-6 text-[0.9375rem]" } as const;

export function buttonClass(variant: keyof typeof BUTTON = "solid", size: keyof typeof BUTTON_SIZE = "md", className?: string) {
  return cn(
    "inline-flex shrink-0 items-center justify-center gap-2 rounded-lg font-medium transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50",
    BUTTON[variant],
    BUTTON_SIZE[size],
    className,
  );
}

export function Sparkbars({
  values,
  tone = "ocean",
  highlight = "last",
  className,
  label,
}: {
  values: number[];
  tone?: Tone;
  highlight?: "last" | "none";
  className?: string;
  label?: string;
}) {
  const peak = Math.max(1, ...values);
  return (
    <div role="img" aria-label={label} className={cn("flex h-16 items-end gap-1", className)}>
      {values.map((v, i) => {
        const last = highlight === "last" && i === values.length - 1;
        return (
          <motion.div
            key={i}
            className={cn("flex-1 rounded-t-sm", last ? FILL[tone] : "bg-ash/60")}
            initial={{ height: 0 }}
            animate={{ height: `${Math.max(4, Math.round((100 * v) / peak))}%` }}
            transition={{ duration: 0.7, ease: EASE, delay: i * 0.04 }}
          />
        );
      })}
    </div>
  );
}

export { motion, AnimatePresence, LayoutGroup } from "motion/react";
