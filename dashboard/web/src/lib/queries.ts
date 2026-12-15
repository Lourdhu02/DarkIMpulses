"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import type {
  Analytics,
  AttemptResult,
  AttemptRow,
  Health,
  Overview,
  AuthState,
  Profile,
  Rewards,
  UpNext,
  User,
  WorkItemDetail,
  WorkTrack,
  WorkTrackSummary,
  QuizInfo,
  Session,
  Settings,
  TimerState,
  TimerStop,
  StreakState,
  PlanState,
  WeekPlan,
  TopicIndexEntry,
  TrackId,
  TrackSummary,
} from "./types";

export const keys = {
  overview: ["overview"] as const,
  topics: ["topics"] as const,
  track: (id: string) => ["track", id] as const,
  analytics: ["analytics"] as const,
  health: ["health"] as const,
  auth: ["auth"] as const,
  profile: ["profile"] as const,
  rewards: ["rewards"] as const,
  work: ["work"] as const,
  workNext: ["work", "next"] as const,
  workTrack: (id: string) => ["work", "track", id] as const,
  workItem: (id: string) => ["work", "item", id] as const,
  settings: ["settings"] as const,
  timer: ["timer"] as const,
  sessions: ["sessions"] as const,
  attempts: ["attempts"] as const,
  attempt: (id: string) => ["attempt", id] as const,
  quizInfo: (topic: string) => ["quiz-info", topic] as const,
};

export const useOverview = () => useQuery({ queryKey: keys.overview, queryFn: () => api.get<Overview>("/api/overview") });

export const useTopics = () =>
  useQuery({
    queryKey: keys.topics,
    queryFn: () => api.get<{ tracks: Record<TrackId, TopicIndexEntry[]> }>("/api/topics"),
    staleTime: 5 * 60_000,
  });

export const useTrack = (id: string) =>
  useQuery({ queryKey: keys.track(id), queryFn: () => api.get<TrackSummary>(`/api/track/${id}`), enabled: !!id });

export const useAnalytics = () => useQuery({ queryKey: keys.analytics, queryFn: () => api.get<Analytics>("/api/analytics") });

export const useHealth = () => useQuery({ queryKey: keys.health, queryFn: () => api.get<Health>("/api/health") });

export const useAuth = () =>
  useQuery({ queryKey: keys.auth, queryFn: () => api.get<AuthState>("/api/auth"), staleTime: 60_000, retry: false });

export const useProfile = () => useQuery({ queryKey: keys.profile, queryFn: () => api.get<Profile>("/api/profile") });

export const useRewards = () =>
  useQuery({ queryKey: keys.rewards, queryFn: () => api.get<Rewards>("/api/rewards"), staleTime: 10_000 });

export function useRewardAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { method: "POST" | "PUT" | "DELETE"; path: string; body?: unknown }) =>
      input.method === "DELETE"
        ? api.del<Record<string, unknown>>(input.path)
        : input.method === "PUT"
          ? api.put<Record<string, unknown>>(input.path, input.body)
          : api.post<Record<string, unknown>>(input.path, input.body ?? {}),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: keys.rewards });
      qc.invalidateQueries({ queryKey: keys.overview });
    },
  });
}

export const useWork = () =>
  useQuery({ queryKey: keys.work, queryFn: () => api.get<{ tracks: WorkTrackSummary[] }>("/api/work").then((r) => r.tracks) });

export const useUpNext = () => useQuery({ queryKey: keys.workNext, queryFn: () => api.get<UpNext>("/api/work/next") });

export const useWorkTrack = (id: string) =>
  useQuery({ queryKey: keys.workTrack(id), queryFn: () => api.get<WorkTrack>(`/api/work/${id}`), enabled: !!id });

export const useWorkItem = (id: string) =>
  useQuery({
    queryKey: keys.workItem(id),
    queryFn: () => api.get<WorkItemDetail>(`/api/work/item?id=${encodeURIComponent(id)}`),
    enabled: !!id,
  });

export const useSettings = () => useQuery({ queryKey: keys.settings, queryFn: () => api.get<Settings>("/api/settings") });

export const useTimer = () =>
  useQuery({ queryKey: keys.timer, queryFn: () => api.get<TimerState>("/api/timer"), refetchInterval: 30_000 });

export const useSessions = () =>
  useQuery({
    queryKey: keys.sessions,
    queryFn: () => api.get<{ sessions: Session[] }>("/api/sessions").then((r) => r.sessions),
  });

export const useAttempts = () =>
  useQuery({
    queryKey: keys.attempts,
    queryFn: () => api.get<{ attempts: AttemptRow[] }>("/api/attempts").then((r) => r.attempts),
  });

export const useAttempt = (id: string) =>
  useQuery({ queryKey: keys.attempt(id), queryFn: () => api.get<AttemptResult>(`/api/attempts/${id}`), enabled: !!id });

export const useQuizInfo = (topic: string) =>
  useQuery({
    queryKey: keys.quizInfo(topic),
    queryFn: () => api.get<QuizInfo>(`/api/quiz/info?topic=${encodeURIComponent(topic)}`),
    enabled: !!topic,
    staleTime: 0,
  });

function useInvalidateAll() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries();
}

export function useTimerAction() {
  const invalidate = useInvalidateAll();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { action: "start" | "pause" | "resume" | "stop" | "break"; body?: Record<string, unknown> }) =>
      api.post<TimerState | TimerStop>(`/api/timer/${args.action}`, args.body ?? {}),
    onSuccess: (data) => {
      const timer = "timer" in data ? data.timer : data;
      qc.setQueryData(keys.timer, timer);
      invalidate();
    },
  });
}

export function useSaveSession() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: (args: { id?: string; body: Record<string, unknown> }) =>
      args.id ? api.put<Session>(`/api/sessions/${args.id}`, args.body) : api.post<Session>("/api/sessions", args.body),
    onSuccess: invalidate,
  });
}

export function useDeleteSession() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: (id: string) => api.del<{ deleted: boolean }>(`/api/sessions/${id}`),
    onSuccess: invalidate,
  });
}

export function useSaveSettings() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: (body: Partial<Settings>) => api.put<Settings>("/api/settings", body),
    onSuccess: invalidate,
  });
}

export function useLogin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { password: string; name?: string; setup?: boolean }) =>
      api.post<{ user: User }>(body.setup ? "/api/setup" : "/api/login", { password: body.password, name: body.name }),
    onSuccess: () => qc.invalidateQueries(),
  });
}

export function useLogout() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: () => api.post<{ ok: true }>("/api/logout"), onSuccess: () => qc.clear() });
}

export function useWorkAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { action: "start" | "done" | "status" | "flags"; body: Record<string, unknown> }) =>
      api.post<{ item: WorkItemDetail; created?: boolean }>(`/api/work/${input.action}`, input.body),
    onSuccess: () => qc.invalidateQueries(),
  });
}

export function useProfileMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { method: "PUT" | "POST" | "DELETE"; path: string; body?: unknown }) =>
      input.method === "DELETE"
        ? api.del<Profile>(input.path)
        : input.method === "PUT"
          ? api.put<Profile>(input.path, input.body)
          : api.post<Profile>(input.path, input.body),
    onSuccess: (data) => {
      qc.setQueryData(keys.profile, data);
      qc.invalidateQueries({ queryKey: keys.profile });
    },
  });
}

export function useAccountMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { path: "/api/account" | "/api/account/password"; method: "PUT" | "POST"; body: unknown }) =>
      input.method === "PUT" ? api.put<{ user: User }>(input.path, input.body) : api.post<{ user: User }>(input.path, input.body),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.auth }),
  });
}

export function useMotivationAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { action: "repair" | "plan" | "week"; body?: Record<string, unknown> }) =>
      api.post<{ streak?: StreakState; plan?: PlanState | null; week_plan?: WeekPlan }>(
        input.action === "repair" ? "/api/streak/repair" : input.action === "plan" ? "/api/plan" : "/api/plan/week",
        input.body ?? {},
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.overview }),
  });
}
