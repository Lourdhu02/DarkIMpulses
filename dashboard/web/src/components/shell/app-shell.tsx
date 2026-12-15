"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { format } from "date-fns";
import {
  Activity,
  BarChart3,
  CircleDollarSign,
  Flame,
  GraduationCap,
  History,
  Home,
  LayoutList,
  LogOut,
  Menu,
  Search,
  Settings,
  Trophy,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Bar, Chip, motion, AnimatePresence, EASE } from "@/components/kit";
import { cn } from "@/lib/utils";
import { fmtCountdown, fmtMultiplier, trackName } from "@/lib/format";
import { useLiveTimer } from "@/hooks/use-live-timer";
import { useAuth, useLogout, useOverview, useProfile, useRewards, useSettings, useWorkItem } from "@/lib/queries";
import { Mark } from "@/components/brand/mark";
import { Wordmark } from "@/components/brand/wordmark";
import { Celebrations } from "@/components/rewards/celebrations";
import { initials } from "@/components/profile/avatar";
import { CommandPalette } from "./command-palette";
import { NAV } from "./nav";

const ICON: Record<string, React.ComponentType<{ className?: string }>> = {
  "/": Home,
  "/work/": LayoutList,
  "/tracks/": GraduationCap,
  "/rewards/": Trophy,
  "/analytics/": BarChart3,
  "/history/": History,
  "/profile/": UserRound,
  "/health/": Activity,
  "/settings/": Settings,
};

function NavList({ onNavigate, id }: { onNavigate?: () => void; id: string }) {
  const pathname = usePathname();
  const overview = useOverview();
  const due = (overview.data?.due_reviews.length ?? 0) + (overview.data?.recheck.length ?? 0);
  return (
    <nav aria-label="Main" className="flex flex-col gap-0.5">
      {NAV.map((item) => {
        const active = item.match(pathname);
        const Icon = ICON[item.href] ?? Home;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "group relative flex h-10 items-center gap-3 rounded-lg px-3 text-sm transition-colors",
              active ? "font-semibold text-background" : "text-graphite hover:bg-paper hover:text-foreground",
            )}
          >
            {active && (
              <motion.span
                layoutId={`nav-pill-${id}`}
                className="absolute inset-0 rounded-lg bg-foreground"
                transition={{ type: "spring", stiffness: 420, damping: 34 }}
              />
            )}
            <Icon className={cn("relative size-[1.05rem] shrink-0 transition-transform duration-200 group-hover:scale-110", active && "text-background")} />
            <span className="relative flex-1">{item.label}</span>
            {item.href === "/" && due > 0 && (
              <span className={cn("relative rounded-full px-1.5 text-[0.625rem] font-semibold tabular-nums", active ? "bg-cherry text-white" : "bg-cherry-soft text-cherry-deep")}>
                {due}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

function RewardsBlock({ onNavigate }: { onNavigate?: () => void }) {
  const rewards = useRewards();
  const overview = useOverview();
  const r = rewards.data;
  if (!r) return <div className="h-[104px] animate-pulse rounded-xl bg-mist/60" />;
  const streak = overview.data?.streak.days ?? r.stats.streak;
  return (
    <Link
      href="/rewards/"
      onClick={onNavigate}
      aria-label={`Level ${r.level.level}, ${r.xp} XP, ${streak} day streak`}
      className="lift block rounded-xl border border-cherry-line bg-cherry-soft p-3.5"
    >
      <div className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-cherry text-white">
          <span className="numeral text-lg">{r.level.level}</span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-2">
            <span className="truncate text-sm font-semibold">{r.level.title}</span>
            <span className="font-mono text-[0.6875rem] tabular-nums text-cherry-deep">{r.xp} XP</span>
          </span>
          <Bar value={r.level.into} max={r.level.need} tone="cherry" className="mt-1.5 bg-cherry-line/70" label="Progress to next level" />
        </span>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        <Chip tone={streak > 0 ? "cherry" : "neutral"} icon={<Flame className="size-3" />} className="h-5 px-2 text-[0.6875rem]">
          {streak}
        </Chip>
        <Chip tone="neutral" className="h-5 px-2 text-[0.6875rem]" title="Check-in combo">
          {fmtMultiplier(r.login.multiplier)}
        </Chip>
        <Chip tone="neutral" icon={<CircleDollarSign className="size-3" />} className="h-5 px-2 text-[0.6875rem]" title="Points to spend">
          {r.balance}
        </Chip>
      </div>
    </Link>
  );
}

function TimerBlock({ onNavigate }: { onNavigate?: () => void }) {
  const { timer, remaining, overtime } = useLiveTimer();
  const overview = useOverview();
  const settings = useSettings();
  const item = useWorkItem(timer?.item ?? "");
  const today = overview.data?.today;
  const active = !!timer?.active;
  const isBreak = active && timer?.phase === "break";
  const running = !!timer?.running;
  const every = Math.max(1, timer?.long_break_every ?? settings.data?.long_break_every ?? 4);
  const blocks = timer?.blocks_today ?? today?.blocks ?? 0;
  const filled = blocks > 0 && blocks % every === 0 ? every : blocks % every;
  const plan = active ? (timer?.plan ?? 0) : (settings.data?.focus_min ?? 25) * 60;
  const done = active && plan > 0 ? Math.min(plan, plan - remaining) : 0;

  const label = !active
    ? "Focus"
    : isBreak
      ? remaining <= 0
        ? "Break over"
        : timer?.long
          ? "Long break"
          : "Break"
      : !running
        ? "Paused"
        : overtime
          ? "Overtime"
          : "Focus";
  const clock = !active ? fmtCountdown(plan) : remaining < 0 ? `+${fmtCountdown(-remaining)}` : fmtCountdown(remaining);
  const what = !active
    ? "No block running"
    : isBreak
      ? "Back to work after this"
      : timer?.item
        ? (item.data?.title ?? timer.item)
        : trackName(timer?.track);
  const tone = overtime && !isBreak ? "cherry" : "ocean";

  return (
    <Link
      href="/"
      onClick={onNavigate}
      className={cn(
        "block rounded-xl border p-3.5 transition-colors",
        active && !isBreak ? (overtime ? "border-cherry-line bg-cherry-soft" : "border-ocean-line bg-ocean-soft") : "border-border bg-card hover:border-ash",
      )}
    >
      <div className="label-caps flex items-center justify-between gap-2">
        <span className="flex items-center gap-2">
          <span className={cn("size-1.5 rounded-full", active ? (tone === "cherry" ? "bg-cherry" : "bg-ocean") : "bg-ash", running && "animate-pulse")} />
          {label}
        </span>
        <span className="flex gap-0.5" aria-label={`${blocks} blocks today`}>
          {Array.from({ length: every }, (_, i) => (
            <span key={i} className={cn("size-1.5 rounded-full", i < filled ? "bg-ocean" : "bg-mist")} />
          ))}
        </span>
      </div>
      <div className={cn("mt-1.5 font-mono text-2xl font-medium tabular-nums", !active && "text-ash")}>{clock}</div>
      <div className="mt-0.5 truncate text-xs text-muted-foreground">{what}</div>
      {active && <Bar value={done} max={plan} tone={tone} className="mt-2.5" label="Block progress" />}
    </Link>
  );
}

function UserBlock({ onNavigate }: { onNavigate?: () => void }) {
  const router = useRouter();
  const auth = useAuth();
  const profile = useProfile();
  const logout = useLogout();
  const user = auth.data?.user;
  if (!user) return null;
  const name = profile.data?.name || user.name;
  const signOut = () =>
    logout.mutate(undefined, {
      onSuccess: () => {
        toast.success("Signed out");
        router.replace("/login/");
      },
      onError: (err) => toast.error(err instanceof Error ? err.message : "Request failed"),
    });
  return (
    <div className="flex items-center gap-2.5">
      <Link href="/profile/" onClick={onNavigate} className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg p-1 transition-colors hover:bg-paper">
        <span className="relative grid size-9 shrink-0 place-items-center overflow-hidden rounded-full bg-foreground text-xs font-semibold text-background">
          {profile.data?.avatar ? (
            <Image src={profile.data.avatar} alt="" fill sizes="36px" unoptimized className="object-cover" />
          ) : (
            initials(name)
          )}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium">{name}</span>
          <span className="block truncate text-[0.6875rem] text-muted-foreground">{format(new Date(), "EEE d MMM")}</span>
        </span>
      </Link>
      <button
        type="button"
        onClick={signOut}
        disabled={logout.isPending}
        aria-label="Sign out"
        title="Sign out"
        className="grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-paper hover:text-cherry disabled:opacity-50"
      >
        <LogOut className="size-4" />
      </button>
    </div>
  );
}

function Brand({ compact }: { compact?: boolean }) {
  return (
    <Link href="/" className="group flex min-w-0 items-center gap-3">
      <Mark size={34} className="transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-105" />
      <span className={cn(compact && "hidden min-[400px]:block")}>
        <Wordmark className="block text-[1.2rem] font-bold leading-none tracking-[-0.04em]" />
        <span className={cn("mt-1 block text-[0.625rem] uppercase tracking-[0.1em] text-muted-foreground", compact && "hidden sm:block")}>
          Index of work
        </span>
      </span>
    </Link>
  );
}

function SearchButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-10 items-center gap-2.5 rounded-lg border border-border bg-paper/70 px-3 text-left text-sm text-muted-foreground transition-colors hover:border-ash hover:text-foreground"
    >
      <Search className="size-4" />
      <span className="flex-1">Search</span>
      <kbd className="rounded border border-border bg-card px-1.5 font-mono text-[0.625rem]">Ctrl K</kbd>
    </button>
  );
}

function MobileStatus() {
  const rewards = useRewards();
  const overview = useOverview();
  if (!rewards.data) return null;
  return (
    <Link href="/rewards/" className="flex items-center gap-1.5" aria-label="Rewards">
      <Chip tone="cherry" icon={<Flame className="size-3" />}>
        {overview.data?.streak.days ?? 0}
      </Chip>
      <Chip>Lv {rewards.data.level.level}</Chip>
    </Link>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [palette, setPalette] = useState(false);
  const [menu, setMenu] = useState(false);
  const pathname = usePathname();
  const bare = pathname.startsWith("/login");

  if (bare) {
    return <div className="min-h-dvh bg-background text-foreground">{children}</div>;
  }

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <aside className="fixed inset-y-0 left-0 hidden w-[272px] flex-col gap-6 overflow-y-auto border-r border-border bg-card px-5 py-6 lg:flex">
        <Brand />
        <SearchButton onClick={() => setPalette(true)} />
        <NavList id="rail" />
        <div className="mt-auto flex flex-col gap-3">
          <RewardsBlock />
          <TimerBlock />
          <UserBlock />
        </div>
      </aside>

      <div className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-border bg-card/90 px-4 py-2.5 backdrop-blur lg:hidden">
        <Brand compact />
        <div className="flex items-center gap-2">
          <MobileStatus />
          <button type="button" onClick={() => setPalette(true)} aria-label="Search" className="grid size-9 place-items-center rounded-lg border border-border bg-card">
            <Search className="size-4" />
          </button>
          <Sheet open={menu} onOpenChange={setMenu}>
            <SheetTrigger asChild>
              <button type="button" aria-label="Open menu" className="grid size-9 place-items-center rounded-lg border border-border bg-card">
                <Menu className="size-4" />
              </button>
            </SheetTrigger>
            <SheetContent side="left" className="w-[292px] border-r border-border bg-card p-5">
              <SheetTitle className="sr-only">Menu</SheetTitle>
              <div className="flex h-full flex-col gap-6 overflow-y-auto">
                <Brand />
                <NavList id="sheet" onNavigate={() => setMenu(false)} />
                <div className="mt-auto flex flex-col gap-3">
                  <RewardsBlock onNavigate={() => setMenu(false)} />
                  <TimerBlock onNavigate={() => setMenu(false)} />
                  <UserBlock onNavigate={() => setMenu(false)} />
                </div>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>

      <main className="lg:pl-[272px]">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.28, ease: EASE }}
            className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:px-10 lg:py-9"
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </main>

      <CommandPalette open={palette} onOpenChange={setPalette} />
      <Celebrations />
    </div>
  );
}
