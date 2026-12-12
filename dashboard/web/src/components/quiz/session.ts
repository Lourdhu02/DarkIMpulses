import { api, beacon } from "@/lib/api";
import { fmtCountdown, resultHref } from "@/lib/format";
import type { ClientQuestion, QuizStart, QuizSubmit } from "@/lib/types";

export type Answer = string | number;
export type ReviewOut = Extract<QuizSubmit, { phase: "review" }>;

export type Screen =
  | { kind: "rules" }
  | { kind: "error"; error: unknown }
  | { kind: "live" }
  | { kind: "violation"; reason: string }
  | { kind: "grading" }
  | { kind: "submit-failed"; error: unknown }
  | { kind: "review"; out: ReviewOut };

export interface QuizState {
  screen: Screen;
  starting: boolean;
  startError: string | null;
  attempt: QuizStart | null;
  idx: number;
  answers: Record<string, Answer>;
  clock: string;
  low: boolean;
  confirm: boolean;
}

export const FULLSCREEN_REFUSED =
  "The browser refused fullscreen, so the quiz did not start. Allow fullscreen for this page and try again.";

const leaveFullscreen = () => {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
};

export function isAnswered(q: ClientQuestion, a: Answer | undefined) {
  if (q.type === "mcq") return Number.isInteger(a);
  if (q.type === "code") return typeof a === "string" && a.trim() !== "" && a !== q.starter;
  return typeof a === "string" && a.trim() !== "";
}

export class QuizSession {
  private readonly topic: string;
  private readonly navigate: (href: string) => void;
  private listeners = new Set<() => void>();
  private live = false;
  private shownAt = 0;
  private endAt = 0;
  private tick: ReturnType<typeof setInterval> | null = null;
  private guard: AbortController | null = null;
  private channel: BroadcastChannel | null = null;
  private times: Record<string, number> = {};
  private state: QuizState = {
    screen: { kind: "rules" },
    starting: false,
    startError: null,
    attempt: null,
    idx: 0,
    answers: {},
    clock: "",
    low: false,
    confirm: false,
  };

  constructor(topic: string, navigate: (href: string) => void) {
    this.topic = topic;
    this.navigate = navigate;
  }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };

  getSnapshot = () => this.state;

  private set(patch: Partial<QuizState>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((fn) => fn());
  }

  private disarm() {
    this.live = false;
    if (this.guard) this.guard.abort();
    this.guard = null;
    if (this.tick) clearInterval(this.tick);
    this.tick = null;
    if (this.channel) this.channel.close();
    this.channel = null;
  }

  violate = (reason: string) => {
    if (!this.live) return;
    const attempt = this.state.attempt!;
    this.disarm();
    beacon("/api/quiz/violation", { attempt_id: attempt.attempt_id, token: attempt.token, reason });
    leaveFullscreen();
    this.set({ screen: { kind: "violation", reason }, confirm: false });
  };

  private arm() {
    this.live = true;
    this.guard = new AbortController();
    const opt = { signal: this.guard.signal, capture: true };
    const on = <E extends Event>(target: EventTarget, type: string, fn: (e: E) => void) =>
      target.addEventListener(type, fn as EventListener, opt);
    on(document, "fullscreenchange", () => {
      if (!document.fullscreenElement) this.violate("Left fullscreen");
    });
    on(document, "visibilitychange", () => {
      if (document.hidden) this.violate("Switched to another tab or window");
    });
    on(window, "blur", (e) => {
      if (e.target === window) this.violate("The quiz window lost focus");
    });
    on(window, "resize", () => {
      if (!document.fullscreenElement) this.violate("Window resized out of fullscreen");
    });
    on(window, "pagehide", () => this.violate("Page closed or reloaded"));
    for (const type of ["copy", "cut", "paste"]) {
      on(document, type, (e) => {
        e.preventDefault();
        this.violate(`Clipboard use (${type})`);
      });
    }
    on(document, "contextmenu", (e) => {
      e.preventDefault();
      this.violate("Opened the context menu");
    });
    on(document, "dragstart", (e) => e.preventDefault());
    on(document, "drop", (e) => e.preventDefault());
    on<KeyboardEvent>(document, "keyup", (e) => {
      if (e.key === "PrintScreen") this.violate("Print Screen pressed");
    });
    on<KeyboardEvent>(document, "keydown", (e) => {
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      const mod = e.ctrlKey || e.metaKey;
      if (key === "PrintScreen") {
        e.preventDefault();
        this.violate("Print Screen pressed");
      } else if (key === "F12") {
        e.preventDefault();
        this.violate("Developer tools shortcut (F12)");
      } else if (mod && e.shiftKey && ["i", "j", "c"].includes(key)) {
        e.preventDefault();
        this.violate(`Developer tools shortcut (Ctrl+Shift+${key.toUpperCase()})`);
      } else if (mod && key === "u") {
        e.preventDefault();
        this.violate("View source shortcut (Ctrl+U)");
      } else if (mod && ["p", "s"].includes(key)) e.preventDefault();
      else if (e.altKey && key === "n") {
        e.preventDefault();
        this.go(this.state.idx + 1);
      } else if (e.altKey && key === "p") {
        e.preventDefault();
        this.go(this.state.idx - 1);
      }
    });
    if ("BroadcastChannel" in window) {
      this.channel = new BroadcastChannel("quiz-proctor");
      this.channel.onmessage = () => this.violate("The app was opened in a second tab");
    }
    if (!document.fullscreenElement) this.violate("Left fullscreen");
  }

  start = async () => {
    if (this.state.starting || this.live) return;
    this.set({ starting: true, startError: null });
    try {
      await Promise.race([
        document.documentElement.requestFullscreen({ navigationUI: "hide" }),
        new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 5000)),
      ]);
      if (!document.fullscreenElement) throw new Error("not fullscreen");
    } catch {
      leaveFullscreen();
      this.set({ starting: false, startError: FULLSCREEN_REFUSED });
      return;
    }
    let attempt: QuizStart;
    try {
      attempt = await api.post<QuizStart>("/api/quiz/start", { topic: this.topic });
    } catch (error) {
      leaveFullscreen();
      this.set({ starting: false, screen: { kind: "error", error } });
      return;
    }
    this.endAt = performance.now() + attempt.seconds_left * 1000;
    const answers: Record<string, Answer> = {};
    attempt.questions.forEach((q) => {
      this.times[q.id] = 0;
      if (q.type === "code" && q.starter !== undefined) answers[q.id] = q.starter;
    });
    this.state = { ...this.state, attempt, answers, idx: 0, starting: false, confirm: false };
    this.arm();
    if (!this.live) return;
    this.tick = setInterval(this.onTick, 250);
    this.shownAt = performance.now();
    const left = (this.endAt - performance.now()) / 1000;
    this.set({ screen: { kind: "live" }, clock: fmtCountdown(left), low: left <= 60 });
  };

  private clockIn() {
    const attempt = this.state.attempt;
    if (!attempt) return;
    const now = performance.now();
    const q = attempt.questions[this.state.idx];
    if (this.shownAt) this.times[q.id] += (now - this.shownAt) / 1000;
    this.shownAt = now;
  }

  go = (next: number) => {
    const attempt = this.state.attempt;
    if (!this.live || !attempt || next < 0 || next >= attempt.questions.length) return;
    this.clockIn();
    this.set({ idx: next, confirm: false });
  };

  private onTick = () => {
    const left = (this.endAt - performance.now()) / 1000;
    const clock = fmtCountdown(left);
    const low = left <= 60;
    if (clock !== this.state.clock || low !== this.state.low) this.set({ clock, low });
    if (left <= 0) void this.submit();
  };

  setAnswer = (id: string, value: Answer) => {
    if (!this.live) return;
    this.set({ answers: { ...this.state.answers, [id]: value } });
  };

  askSubmit = () => {
    if (this.live) this.set({ confirm: true });
  };

  cancelSubmit = () => this.set({ confirm: false });

  submit = async () => {
    const attempt = this.state.attempt;
    if (!this.live || !attempt) return;
    this.clockIn();
    this.disarm();
    leaveFullscreen();
    this.set({ screen: { kind: "grading" }, confirm: false });
    const rounded = Object.fromEntries(Object.entries(this.times).map(([k, v]) => [k, Math.round(v)]));
    try {
      const out = await api.post<QuizSubmit>("/api/quiz/submit", {
        attempt_id: attempt.attempt_id,
        token: attempt.token,
        answers: this.state.answers,
        times: rounded,
      });
      if (out.phase === "review") this.set({ screen: { kind: "review", out } });
      else this.navigate(resultHref(attempt.attempt_id));
    } catch (error) {
      this.set({ screen: { kind: "submit-failed", error } });
    }
  };

  saveRubric = async (ticks: Record<string, number[]>) => {
    const attempt = this.state.attempt!;
    await api.post("/api/quiz/rubric", { attempt_id: attempt.attempt_id, token: attempt.token, ticks });
    this.navigate(resultHref(attempt.attempt_id));
  };

  dispose = () => {
    if (this.live) this.violate("Navigated away from the quiz");
    this.disarm();
  };
}

export function editorKeys(e: React.KeyboardEvent<HTMLTextAreaElement>) {
  const ta = e.currentTarget;
  const { selectionStart: start, selectionEnd: end, value } = ta;
  const lineStart = value.lastIndexOf("\n", start - 1) + 1;
  const before = value.slice(lineStart, start);
  if (e.key === "Tab" && !e.ctrlKey && !e.altKey && !e.metaKey) {
    e.preventDefault();
    if (e.shiftKey) {
      const strip = Math.min(4, /^ */.exec(value.slice(lineStart))![0].length);
      if (strip) ta.setRangeText("", lineStart, lineStart + strip, "preserve");
    } else {
      ta.setRangeText(" ".repeat(4 - (before.length % 4)), start, end, "end");
    }
  } else if (e.key === "Enter" && !e.ctrlKey && !e.altKey && !e.metaKey) {
    e.preventDefault();
    let indent = /^ */.exec(before)![0];
    if (before.trimEnd().endsWith(":")) indent += "    ";
    ta.setRangeText("\n" + indent, start, end, "end");
  } else if (e.key === "Backspace" && start === end && before.length && !before.trim()) {
    e.preventDefault();
    const strip = before.length % 4 || 4;
    ta.setRangeText("", start - strip, start, "end");
  } else {
    return;
  }
  ta.dispatchEvent(new Event("input", { bubbles: true }));
}
