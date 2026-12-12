"use client";

import { useEffect, useState } from "react";
import { useTimer } from "@/lib/queries";

export function useLiveTimer() {
  const query = useTimer();
  const [now, setNow] = useState(() => Date.now());
  const timer = query.data;

  useEffect(() => {
    if (!timer?.running) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [timer?.running]);

  const base = timer?.elapsed ?? 0;
  const drift = timer?.running ? Math.max(0, Math.floor((now - query.dataUpdatedAt) / 1000)) : 0;
  return { ...query, timer, elapsed: base + drift };
}
