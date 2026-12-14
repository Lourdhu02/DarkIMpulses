"use client";

import { useEffect, useState } from "react";
import { useTimer } from "@/lib/queries";

export function useLiveTimer() {
  const query = useTimer();
  const [now, setNow] = useState(() => Date.now());
  const timer = query.data;
  const active = !!timer?.active;

  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [active]);

  const since = active ? Math.max(0, Math.floor((now - query.dataUpdatedAt) / 1000)) : 0;
  const elapsed = (timer?.elapsed ?? 0) + (timer?.running ? since : 0);
  const plan = timer?.plan ?? 0;
  const remaining = active ? plan - elapsed : 0;
  const overtime = active && plan > 0 && elapsed > plan;
  const pausedFor = active && !timer?.running ? (timer?.paused_for ?? 0) + since : 0;
  const cap = timer?.pause_cap ?? 0;
  const pauseOver = active && !timer?.running && cap > 0 && pausedFor > cap;

  return { ...query, timer, elapsed, remaining, overtime, pausedFor, pauseOver };
}
