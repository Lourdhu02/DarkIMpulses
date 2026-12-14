"use client";

import { useCallback, useRef } from "react";

type AudioWindow = Window & { webkitAudioContext?: typeof AudioContext };

export function useChime() {
  const ctx = useRef<AudioContext | null>(null);

  const context = useCallback(() => {
    if (typeof window === "undefined") return null;
    const Ctor = window.AudioContext ?? (window as AudioWindow).webkitAudioContext;
    if (!Ctor) return null;
    ctx.current ??= new Ctor();
    if (ctx.current.state === "suspended") void ctx.current.resume();
    return ctx.current;
  }, []);

  const prime = useCallback(() => {
    context();
  }, [context]);

  const chime = useCallback(() => {
    const ac = context();
    if (!ac) return;
    const tone = (freq: number, at: number, len: number) => {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.25, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + len);
      osc.connect(gain).connect(ac.destination);
      osc.start(at);
      osc.stop(at + len);
    };
    const t = ac.currentTime;
    tone(880, t, 0.2);
    tone(1320, t + 0.24, 0.32);
  }, [context]);

  return { chime, prime };
}
