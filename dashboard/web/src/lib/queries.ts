"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import type {
  Analytics,
  AttemptResult,
  AttemptRow,
  Health,
  Overview,
  Practice,
  QuizInfo,
  Session,
  Settings,
  TimerState,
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
  practice: ["practice"] as const,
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

export const usePractice = () =>
  useQuery({ queryKey: keys.practice, queryFn: () => api.get<Practice>("/api/practice") });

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
    mutationFn: (args: { action: "start" | "pause" | "resume" | "stop"; body?: Record<string, unknown> }) =>
      api.post<TimerState | { timer: TimerState; session: Session | null }>(`/api/timer/${args.action}`, args.body ?? {}),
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
