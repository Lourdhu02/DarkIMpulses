export type TrackId =
  | "python"
  | "postgresql"
  | "bash"
  | "git"
  | "dsa"
  | "networking"
  | "system-design"
  | "ai";

export type TopicStatus = "not_started" | "in_progress" | "passed" | "failed" | "recheck_due";
export type AttemptStatus = "passed" | "failed" | "violation" | "timeout" | "abandoned";
export type QuestionType = "mcq" | "short" | "code" | "explain";

export interface TopicState {
  status: TopicStatus;
  passed: boolean;
  attempts: number;
  best: number | null;
  last_score: number | null;
  last_status: AttemptStatus | null;
  last_finished: string | null;
  locked_until: string | null;
  recheck_on: string | null;
  seconds: number;
}

export interface TopicView extends TopicState {
  topic: string;
  track: TrackId;
  title: string;
  phase: string;
  order: number;
  est_hours: number;
  plan_ref: string;
  draw: number;
  time_limit_min: number;
  pass_mark: number;
  questions: number;
}

export interface Phase {
  name: string;
  total: number;
  passed: number;
  topics?: TopicView[];
}

export interface TrackSummary {
  track: TrackId;
  total: number;
  passed: number;
  mastery: number;
  hours: number;
  est_hours: number;
  questions?: number;
  phases: Phase[];
  next: TopicView | null;
}

export interface TimerState {
  active: boolean;
  running?: boolean;
  elapsed?: number;
  track?: TrackId;
  topic?: string | null;
  note?: string;
  started?: string;
}

export interface DueReview {
  source: string;
  kind: string;
  id: string;
  name: string;
  due: string;
  overdue_days: number;
}

export interface Overview {
  today: {
    date: string;
    minutes: number;
    target: number;
    streak: number;
    longest_streak: number;
    week_minutes: number;
  };
  timer: TimerState;
  due_reviews: DueReview[];
  recheck: TopicView[];
  tracks: TrackSummary[];
  warnings: number;
}

export interface TopicIndexEntry {
  topic: string;
  title: string;
  order: number;
}

export interface Session {
  id: string;
  track: TrackId;
  topic: string | null;
  start: string;
  end: string;
  seconds: number;
  note: string;
  source: "timer" | "manual";
}

export interface PerQuestion {
  id: string;
  type: QuestionType;
  difficulty: number;
  correct: number;
  seconds: number;
}

export interface AttemptRecord {
  id: string;
  topic: string;
  track: TrackId;
  started: string;
  finished: string;
  score: number;
  passed: boolean;
  status: AttemptStatus;
  violation: string | null;
  duration_s: number;
  per_question?: PerQuestion[];
}

export interface AttemptRow extends AttemptRecord {
  title: string;
  questions: number;
}

export interface Analytics {
  heatmap: { date: string; minutes: number }[];
  weeks: { week_start: string; hours: Record<TrackId, number> }[];
  trend: { finished: string; score: number; passed: boolean; topic: string; title: string; track: TrackId }[];
  radar: { track: TrackId; mastery: number; passed: number; total: number }[];
  by_difficulty: { key: string; n: number; accuracy: number | null }[];
  by_type: { key: QuestionType; n: number; accuracy: number | null }[];
  weakest: {
    topic: string;
    title: string;
    track: TrackId;
    score: number;
    finished: string;
    attempts: number;
    available: boolean;
  }[];
  pace: {
    track: TrackId;
    remaining_hours: number;
    weekly_hours: number;
    weeks_left: number | null;
    finish: string | null;
    total: number;
  }[];
  violations: {
    total: number;
    last_30_days: number;
    recent: { finished: string; reason: string | null; title: string }[];
  };
  attempts: { total: number; by_status: Partial<Record<AttemptStatus, number>> };
  totals: { hours: number; sessions: number };
}

export interface Health {
  tracks: {
    track: TrackId;
    topics: number;
    questions: number;
    types: Record<QuestionType, number>;
    est_hours: number;
  }[];
  warnings: { file: string; message: string }[];
  demo: boolean;
  paths: { banks: string; sessions: string; attempts: string };
}

export interface Settings {
  target_weekday_min: number;
  target_weekend_min: number;
  cooldown_hours: number;
  recheck_days: number[];
}

export interface QuizInfo {
  topic: string;
  track: TrackId;
  title: string;
  phase: string;
  draw: number;
  pool: number;
  types: Partial<Record<QuestionType, number>>;
  time_limit_min: number;
  pass_mark: number;
  cooldown_hours: number;
  state: TopicState;
  attempt_open: boolean;
}

export interface ClientQuestion {
  id: string;
  type: QuestionType;
  difficulty: number;
  prompt: string;
  options?: string[];
  answer_kind?: "number" | "text";
  starter?: string;
}

export interface QuizStart {
  attempt_id: string;
  token: string;
  topic: string;
  track: TrackId;
  title: string;
  pass_mark: number;
  started: string;
  deadline: string;
  seconds_left: number;
  questions: ClientQuestion[];
}

export interface ReviewItem {
  id: string;
  prompt: string;
  your_answer: string;
  model_answer: string;
  rubric: string[];
}

export type QuizSubmit =
  | { phase: "done"; attempt: AttemptRecord }
  | { phase: "review"; attempt_id: string; review_deadline: string; items: ReviewItem[] };

export interface CodeTest {
  expr: string;
  expected: unknown;
  passed: boolean;
  got?: unknown;
  error?: string;
}

export type ResultQuestion =
  | { id: string; type: "mcq"; prompt: string; explain: string; options: string[]; chosen: number | null; answer: number }
  | { id: string; type: "short"; prompt: string; explain: string; your_answer: string; match: string; accept: unknown[] }
  | { id: string; type: "code"; prompt: string; explain: string; your_answer: string; solution: string; tests: CodeTest[] }
  | {
      id: string;
      type: "explain";
      prompt: string;
      explain: string;
      your_answer: string;
      model_answer: string;
      rubric: string[];
      ticked: number[];
    };

export interface AttemptResult {
  attempt: AttemptRecord;
  title: string;
  pass_mark: number | null;
  questions: ResultQuestion[];
  state: TopicState | null;
}

export interface PracticeItem {
  track: TrackId;
  source: string;
  kind: string;
  id: string;
  name: string;
  group: string;
  difficulty: string;
  first: string;
  last: string | null;
  next: string | null;
  due: boolean;
  step: number | null;
  assisted: boolean | null;
}

export interface Practice {
  today: string;
  items: PracticeItem[];
}
