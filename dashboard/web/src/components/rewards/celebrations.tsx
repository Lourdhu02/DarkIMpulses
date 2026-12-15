"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Zap } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { buttonClass, motion, EASE } from "@/components/kit";
import { fmtMultiplier } from "@/lib/format";
import { useAuth, useRewardAction, useRewards } from "@/lib/queries";
import type { Rewards } from "@/lib/types";
import { BADGE_ICON } from "./parts";

const COLORS = ["var(--cherry)", "var(--ocean)", "var(--ink)", "var(--cherry-line)", "var(--ocean-line)"];

function Burst() {
  const bits = useMemo(
    () =>
      Array.from({ length: 36 }, (_, i) => {
        const angle = (i / 36) * Math.PI * 2 + (i % 3) * 0.2;
        const reach = 110 + ((i * 53) % 120);
        return { x: Math.cos(angle) * reach, y: Math.sin(angle) * reach - 30, r: (i * 47) % 360, c: COLORS[i % COLORS.length], s: 6 + (i % 4) * 2 };
      }),
    [],
  );
  return (
    <div aria-hidden className="pointer-events-none absolute left-1/2 top-24 z-0">
      {bits.map((b, i) => (
        <motion.span
          key={i}
          className="absolute block rounded-[2px]"
          style={{ width: b.s, height: b.s, background: b.c }}
          initial={{ x: 0, y: 0, opacity: 1, rotate: 0, scale: 0.4 }}
          animate={{ x: b.x, y: [0, b.y, b.y + 90], opacity: [1, 1, 0], rotate: b.r, scale: 1 }}
          transition={{ duration: 1.5, ease: EASE, delay: (i % 6) * 0.015 }}
        />
      ))}
    </div>
  );
}

function useXpToasts(rewards: Rewards | undefined) {
  const last = useRef<number | null>(null);
  useEffect(() => {
    if (!rewards) return;
    const prev = last.current;
    last.current = rewards.xp;
    if (prev !== null && rewards.xp > prev) {
      toast(`+${rewards.xp - prev} XP`, {
        description: `${rewards.level.to_next} to level ${rewards.level.level + 1}`,
        icon: <Zap className="size-4 text-cherry" />,
      });
    }
  }, [rewards]);

  useEffect(() => {
    if (!rewards?.login.checked_today) return;
    const today = rewards.login.days[rewards.login.days.length - 1]?.date;
    const key = `checkin-toast:${today}`;
    try {
      if (window.localStorage.getItem(key)) return;
      window.localStorage.setItem(key, "1");
    } catch {
      return;
    }
    toast(`Day ${rewards.login.streak} check-in  +${rewards.login.bonus_today} XP`, {
      description:
        rewards.login.multiplier > 1 ? `Combo ${fmtMultiplier(rewards.login.multiplier)} on today's points` : "Come back tomorrow to start the combo",
      icon: <Zap className="size-4 text-cherry" />,
    });
  }, [rewards]);
}

export function Celebrations() {
  const auth = useAuth();
  const signedIn = !!auth.data?.user;
  return signedIn ? <CelebrationsInner /> : null;
}

function CelebrationsInner() {
  const rewards = useRewards();
  const ack = useRewardAction();
  const data = rewards.data;
  useXpToasts(data);
  const [dismissed, setDismissed] = useState("");

  const fresh = data?.fresh;
  const badges = data ? data.badges.filter((b) => fresh?.badges.includes(b.id)) : [];
  const level = fresh?.level ?? null;
  const signature = `${level ?? ""}|${badges.map((b) => b.id).join(",")}`;
  const open = !!data && (level !== null || badges.length > 0) && dismissed !== signature;

  const close = () => {
    setDismissed(signature);
    ack.mutate({ method: "POST", path: "/api/rewards/ack", body: { badges: badges.map((b) => b.id), level: level ?? undefined } });
  };

  if (!data) return null;

  return (
    <Dialog open={open} onOpenChange={(v) => !v && close()}>
      <DialogContent showCloseButton={false} className="overflow-hidden rounded-2xl border border-border p-0 shadow-pop ring-0 sm:max-w-md">
        {open && <Burst />}
        <div className="relative z-10 flex flex-col items-center gap-5 px-8 pb-8 pt-10 text-center">
          <motion.div
            initial={{ scale: 0.3, rotate: -20, opacity: 0 }}
            animate={{ scale: 1, rotate: 0, opacity: 1 }}
            transition={{ type: "spring", stiffness: 260, damping: 16 }}
            className="grid size-24 place-items-center rounded-full bg-cherry text-white glow-cherry"
          >
            {level !== null ? <span className="numeral text-5xl">{level}</span> : <Zap className="size-10" />}
          </motion.div>
          <div>
            <DialogTitle className="text-2xl font-semibold tracking-[-0.02em]">
              {level !== null ? `Level ${level}: ${data.level.title}` : badges.length === 1 ? "Badge unlocked" : `${badges.length} badges unlocked`}
            </DialogTitle>
            <DialogDescription className="mt-1.5 text-sm text-muted-foreground">
              {level !== null
                ? `${data.xp} XP earned. ${data.level.to_next} to the next level.`
                : "Added to your badges."}
            </DialogDescription>
          </div>
          {badges.length > 0 && (
            <ul className="flex w-full flex-col gap-2 text-left">
              {badges.slice(0, 5).map((b, i) => {
                const Icon = BADGE_ICON[b.group];
                return (
                  <motion.li
                    key={b.id}
                    initial={{ opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.35, ease: EASE, delay: 0.25 + i * 0.08 }}
                    className="flex items-center gap-3 rounded-xl border border-cherry-line bg-cherry-soft px-3 py-2.5"
                  >
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-cherry text-white">
                      <Icon className="size-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{b.title}</span>
                      <span className="block truncate text-xs text-muted-foreground">{b.description}</span>
                    </span>
                  </motion.li>
                );
              })}
              {badges.length > 5 && <li className="text-center text-xs text-muted-foreground">and {badges.length - 5} more</li>}
            </ul>
          )}
          <button type="button" onClick={close} className={buttonClass("solid", "md", "w-full")}>
            Keep going
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
