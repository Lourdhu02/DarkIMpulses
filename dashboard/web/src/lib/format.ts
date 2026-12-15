import { format, formatDistanceToNowStrict, parseISO } from "date-fns";
import type { AttemptStatus, QuestionType, TopicStatus, TrackId } from "./types";

export const TRACKS: { id: TrackId; name: string; short: string }[] = [
  { id: "python", name: "Python", short: "PY" },
  { id: "postgresql", name: "PostgreSQL", short: "PG" },
  { id: "bash", name: "Bash", short: "SH" },
  { id: "git", name: "Git", short: "GT" },
  { id: "dsa", name: "DSA", short: "DS" },
  { id: "networking", name: "Networking", short: "NW" },
  { id: "system-design", name: "System design", short: "SD" },
  { id: "ai", name: "AI", short: "AI" },
];

export const TRACK_SHADES: Record<TrackId, string> = {
  python: "#0a0a0a",
  postgresql: "#2b2b2b",
  bash: "#474747",
  git: "#636363",
  dsa: "#808080",
  networking: "#9c9c9c",
  "system-design": "#b8b8b8",
  ai: "#d4d4d4",
};

const BY_ID = Object.fromEntries(TRACKS.map((t) => [t.id, t]));

export const trackName = (id: string | null | undefined) => (id && BY_ID[id]?.name) || id || "Unknown";
export const trackIndex = (id: string) => TRACKS.findIndex((t) => t.id === id) + 1;

export const STATUS_LABEL: Record<TopicStatus | AttemptStatus, string> = {
  not_started: "Not started",
  in_progress: "In progress",
  passed: "Passed",
  failed: "Failed",
  recheck_due: "Re-check due",
  violation: "Violation",
  timeout: "Timed out",
  abandoned: "Abandoned",
};

export const TYPE_LABEL: Record<QuestionType, string> = {
  mcq: "Multiple choice",
  short: "Short answer",
  code: "Code",
  explain: "Written answer",
};

export const LEVEL_LABEL: Record<number, string> = { 1: "Recall", 2: "Apply", 3: "Reason" };

export const pad = (n: number, width = 2) => String(n).padStart(width, "0");

const toDate = (value: string | Date) => (typeof value === "string" ? parseISO(value) : value);

export const fmtDate = (value: string | Date) => format(toDate(value), "d MMM yyyy");
export const fmtShortDate = (value: string | Date) => format(toDate(value), "d MMM");
export const fmtDateTime = (value: string | Date) => format(toDate(value), "d MMM yyyy, HH:mm");
export const fmtTime = (value: string | Date) => format(toDate(value), "HH:mm");
export const fmtWeekday = (value: string | Date) => format(toDate(value), "EEEE");
export const fmtRelative = (value: string | Date) => formatDistanceToNowStrict(toDate(value), { addSuffix: true });

export function fmtMinutes(minutes: number) {
  const m = Math.round(minutes);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h}h ${r}m` : `${h}h`;
}

export function fmtHours(hours: number) {
  if (hours < 1) return `${Math.round(hours * 60)}m`;
  return `${hours.toFixed(hours < 10 ? 1 : 0)}h`;
}

export function fmtClock(seconds: number) {
  const s = Math.max(0, Math.floor(seconds));
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}

export function fmtCountdown(seconds: number) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
}

export function fmtDuration(seconds: number) {
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return `${s}s`;
  return fmtMinutes(s / 60);
}

export const fmtPct = (value: number | null | undefined, digits = 0) =>
  value === null || value === undefined ? "—" : `${value.toFixed(digits)}%`;

export const quizHref = (topic: string) => `/quiz/?topic=${encodeURIComponent(topic)}`;
export const trackHref = (track: string) => `/track/?name=${encodeURIComponent(track)}`;
export const resultHref = (id: string) => `/result/?id=${encodeURIComponent(id)}`;
export const workHref = (track: string) => `/work/?track=${encodeURIComponent(track)}`;
export const itemHref = (id: string) => `/item/?id=${encodeURIComponent(id)}`;

export const WORK_TYPE_LABEL: Record<string, string> = {
  problem: "Problem",
  drill: "Drill",
  build: "Build",
  case: "Case",
  topic: "Topic",
  lab: "Lab",
};

export const WORK_STATUS_LABEL: Record<string, string> = {
  not_started: "Not started",
  in_progress: "In progress",
  done: "Done",
  review_due: "Review due",
  skipped: "Skipped",
};

export const POINT_KIND_LABEL: Record<string, string> = {
  item: "Item",
  review: "Review",
  quiz: "Quiz",
  login: "Check-in",
  commit: "Commit",
};

export const fmtMultiplier = (m: number) => `×${m.toFixed(2).replace(/0$/, "")}`;
