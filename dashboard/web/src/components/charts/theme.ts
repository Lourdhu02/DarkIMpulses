export const axis = {
  tick: { fontSize: 11, fill: "#6b6b6b", fontFamily: "var(--font-sans)" },
  axisLine: false,
  tickLine: false,
} as const;

export const grid = { stroke: "#e4e4e4", vertical: false } as const;

export const INK = "#0a0a0a";
export const STEEL = "#8a8a8a";
export const ASH = "#bdbdbd";
export const MIST = "#e4e4e4";

export const HEAT = ["#f4f4f4", "#cfcfcf", "#9a9a9a", "#5c5c5c", "#0a0a0a"];

export function heatLevel(minutes: number, target: number) {
  if (minutes <= 0) return 0;
  const r = minutes / Math.max(target, 1);
  if (r < 0.25) return 1;
  if (r < 0.75) return 2;
  if (r < 1) return 3;
  return 4;
}
