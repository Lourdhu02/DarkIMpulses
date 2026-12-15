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

export type TimerPhase = "focus" | "break";

export interface TimerState {
  active: boolean;
  running?: boolean;
  phase?: TimerPhase;
  elapsed?: number;
  plan?: number;
  remaining?: number;
  overtime?: boolean;
  track?: TrackId | "break";
  topic?: string | null;
  item?: string | null;
  note?: string;
  started?: string;
  paused_for?: number;
  paused_total?: number;
  pause_cap?: number;
  pause_over?: boolean;
  blocks_today?: number;
  long_break_every?: number;
  long?: boolean;
}

export interface TimerStop {
  timer: TimerState;
  session: Session | null;
  next: { phase: "break"; long: boolean; minutes: number } | null;
}

export interface WeekDay {
  date: string;
  active: boolean;
  today: boolean;
  future: boolean;
}

export interface StreakState {
  days: number;
  longest: number;
  weeks: number;
  broken_on: string | null;
  repair_available: boolean;
  repairs_left: number;
  allowance: number;
  week: { start: string; days: WeekDay[]; done: number; target: number; rest_left: number; on_track: boolean };
}

export interface ScoreState {
  week: number;
  last_week: number;
  total: number;
  weeks: { week_start: string; points: number }[];
  by_track: { track: TrackId; points: number }[];
  recent: LedgerRow[];
}

export type PointKind = "item" | "review" | "quiz" | "login" | "commit";

export interface LedgerRow {
  day: string;
  track: TrackId | "";
  item: string;
  kind: PointKind;
  points: number;
  bonus: number;
  detail: string;
}

export interface LevelState {
  level: number;
  title: string;
  into: number;
  need: number;
  pct: number;
  to_next: number;
  next_title: string;
}

export type BadgeGroup = "work" | "review" | "quiz" | "streak" | "focus" | "code" | "level";

export interface Badge {
  id: string;
  title: string;
  description: string;
  group: BadgeGroup;
  value: number;
  target: number;
  unlocked: boolean;
  unlocked_on: string | null;
  fresh: boolean;
}

export interface ShopReward {
  id: string;
  title: string;
  cost: number;
  note: string;
  created: string;
}

export interface Redemption {
  id: string;
  reward: string;
  title: string;
  cost: number;
  at: string;
}

export interface RewardStats {
  items_done: number;
  unassisted: number;
  hard_done: number;
  tracks_touched: number;
  reviews: number;
  quizzes_passed: number;
  perfect_quizzes: number;
  blocks: number;
  hours: number;
  sessions: number;
  commits: number;
  streak: number;
  streak_longest: number;
  login_longest: number;
  level: number;
  redeemed: number;
}

export interface Rewards {
  xp: number;
  spent: number;
  balance: number;
  level: LevelState;
  today: { points: number; counts: Record<PointKind, number> };
  login: {
    streak: number;
    longest: number;
    total_days: number;
    checked_today: boolean;
    bonus_today: number;
    next_bonus: number;
    multiplier: number;
    next_multiplier: number;
    max_multiplier: number;
    days: { date: string; checked: boolean; today: boolean }[];
  };
  commits: {
    available: boolean;
    today: number;
    week: number;
    total: number;
    points_each: number;
    daily_cap: number;
    capped_today: boolean;
    recent: { hash: string; day: string; subject: string; points: number }[];
  };
  badges: Badge[];
  fresh: { badges: string[]; level: number | null };
  sources: Record<PointKind, number>;
  ledger: LedgerRow[];
  shop: ShopReward[];
  redemptions: Redemption[];
  stats: RewardStats;
}

export interface AssistedRatio {
  track: TrackId;
  done: number;
  assisted: number;
  unassisted_pct: number;
}

export interface PlanState {
  date: string;
  item: WorkSlim;
  time: string;
  is_today: boolean;
}

export interface WeekPlan {
  week_start: string;
  set: boolean;
  minutes: number;
  note: string;
  fresh_start: boolean;
  prompt: boolean;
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
    blocks: number;
  };
  streak: StreakState;
  score: ScoreState;
  assisted: AssistedRatio[];
  plan: PlanState | null;
  week_plan: WeekPlan;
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
  item: string | null;
  kind: "focus" | "manual";
  plan_s: number;
  paused_s: number;
  outcome: "completed" | "overtime" | "abandoned" | "";
  reflection: string;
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
  focus_min: number;
  break_min: number;
  long_break_min: number;
  long_break_every: number;
  pause_cap_min: number;
  auto_break: boolean;
  sound: boolean;
  week_days: number;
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

export type WorkType = "problem" | "drill" | "build" | "case" | "topic" | "lab";
export type WorkStatus = "not_started" | "in_progress" | "done" | "review_due" | "skipped";

export interface WorkLink {
  label: string;
  url: string;
}

export interface WorkItem {
  id: string;
  track: TrackId;
  order: number;
  phase: string;
  phase_title: string;
  type: WorkType;
  title: string;
  difficulty: "easy" | "medium" | "hard" | "";
  minutes: number;
  links: WorkLink[];
  body: string;
  hint: string;
  check: string;
  file: string;
  template: string;
  quiz: string;
  tags: string[];
  status: WorkStatus;
  first_done: string | null;
  last_review: string | null;
  next_review: string | null;
  step: number;
  assisted: 0 | 1 | null;
  leetcode: boolean;
  minutes_spent?: number;
  note: string;
  started: string | null;
  retired: boolean;
  file_exists: boolean;
}

export type WorkSlim = Pick<
  WorkItem,
  | "id" | "track" | "order" | "phase" | "phase_title" | "type" | "title" | "difficulty" | "minutes" | "file" | "quiz"
  | "status" | "next_review" | "step" | "leetcode" | "file_exists" | "started"
> & { reason?: "review" | "in_progress" | "next" };

export interface WorkItemDetail extends WorkItem {
  prev: WorkSlim | null;
  next: WorkSlim | null;
}

export interface WorkPhase {
  key: string;
  title: string;
  note?: string;
  total: number;
  done: number;
}

export interface WorkTrackSummary {
  track: TrackId;
  title: string;
  total: number;
  counts: Record<WorkStatus, number>;
  phases: WorkPhase[];
  next: WorkSlim | null;
}

export interface WorkTrack {
  track: TrackId;
  title: string;
  phases: { key: string; title: string; note?: string }[];
  items: WorkItem[];
}

export interface UpNext {
  today: string;
  items: WorkSlim[];
  floor: WorkSlim | null;
}

export interface User {
  id: number;
  name: string;
}

export interface AuthState {
  setup: boolean;
  user: User | null;
}

export interface ProfileLink {
  id: string;
  label: string;
  url: string;
}

export type CompanyStatus = "interested" | "applied" | "interviewing" | "offer" | "rejected" | "closed";

export interface Company {
  id: string;
  name: string;
  role: string;
  status: CompanyStatus;
  url: string;
  note: string;
  updated: string;
}

export interface Resume {
  id: string;
  label: string;
  filename: string;
  size: number;
  uploaded: string;
}

export interface Profile {
  name: string;
  headline: string;
  location: string;
  phone: string;
  summary: string;
  emails: string[];
  github: string;
  leetcode: string;
  linkedin: string;
  website: string;
  links: ProfileLink[];
  companies: Company[];
  resumes: Resume[];
  avatar: string | null;
}
