import type { TrackId } from "@/lib/types";

export const INK = "#0a0a0a";
export const GRAPHITE = "#4a4a4a";
export const MUTED = "#6b6b6b";
export const STEEL = "#8a8a8a";
export const ASH = "#bdbdbd";
export const MIST = "#e4e4e4";

export const OCEAN = "#0b6fb8";
export const OCEAN_DEEP = "#095a96";
export const OCEAN_MID = "#7fb4dc";
export const OCEAN_LINE = "#bcd9ef";
export const OCEAN_SOFT = "#e8f2fa";

export const CHERRY = "#c8102e";
export const CHERRY_DEEP = "#9f0d25";
export const CHERRY_LINE = "#f3c5cd";
export const CHERRY_SOFT = "#fdecef";

export const axis = {
  tick: { fontSize: 11, fill: MUTED, fontFamily: "var(--font-sans)" },
  axisLine: false,
  tickLine: false,
} as const;

export const grid = { stroke: "var(--mist)", vertical: false } as const;

export const cursorFill = { fill: "var(--paper)", radius: 6 } as const;
export const cursorLine = { stroke: ASH, strokeWidth: 1, strokeDasharray: "3 3" } as const;

export const BAR_RADIUS: [number, number, number, number] = [4, 4, 0, 0];

export const enter = { isAnimationActive: true, animationDuration: 700, animationEasing: "ease-out" } as const;

export const TRACK_COLORS: Record<TrackId, string> = {
  python: OCEAN,
  postgresql: INK,
  bash: OCEAN_MID,
  git: GRAPHITE,
  dsa: OCEAN_LINE,
  networking: "#063f6b",
  "system-design": ASH,
  ai: MUTED,
};

export const HEAT = [MIST, OCEAN_LINE, OCEAN_MID, "#3d8fcb", OCEAN];

export function heatLevel(minutes: number, target: number) {
  if (minutes <= 0) return 0;
  const r = minutes / Math.max(target, 1);
  if (r < 0.25) return 1;
  if (r < 0.75) return 2;
  if (r < 1) return 3;
  return 4;
}
