"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { format } from "date-fns";
import { Menu } from "lucide-react";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { fmtCountdown, pad, trackName } from "@/lib/format";
import { useLiveTimer } from "@/hooks/use-live-timer";
import { useAuth, useLogout, useOverview, useSettings, useWorkItem } from "@/lib/queries";
import { toast } from "sonner";
import { Mark } from "@/components/brand/mark";
import { Wordmark } from "@/components/brand/wordmark";
import { CommandPalette } from "./command-palette";
import { NAV } from "./nav";

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className="flex flex-col">
      {NAV.map((item, i) => {
        const active = item.match(pathname);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "group flex items-baseline gap-4 border-b border-border py-2.5 text-[0.9375rem] transition-colors",
              active ? "font-semibold text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <span className={cn("font-mono text-[0.6875rem]", active ? "text-foreground" : "text-[var(--ash)]")}>{pad(i + 1)}</span>
            <span className="flex-1">{item.label}</span>
            {active && <span aria-hidden className="h-2 w-2 self-center bg-foreground" />}
          </Link>
        );
      })}
    </nav>
  );
}

function blocksGlyphs(done: number, every: number) {
  const total = Math.max(1, every || 1);
  const filled = done % total;
  const show = done > 0 && filled === 0 ? total : filled;
  return "■".repeat(show) + "□".repeat(Math.max(0, total - show));
}

function TimerBlock() {
  const { timer, remaining, overtime } = useLiveTimer();
  const overview = useOverview();
  const settings = useSettings();
  const item = useWorkItem(timer?.item ?? "");
  const today = overview.data?.today;
  const active = !!timer?.active;
  const isBreak = active && timer?.phase === "break";
  const running = !!timer?.running;
  const every = timer?.long_break_every ?? settings.data?.long_break_every ?? 4;
  const blocks = timer?.blocks_today ?? today?.blocks ?? 0;
  const goal = today ? `${Math.round(today.minutes)} / ${today.target} min` : null;
  const glyphs = (
    <span className="font-mono" aria-label={`${blocks} of ${every} blocks today`}>
      {blocksGlyphs(blocks, every)}
    </span>
  );

  if (!active) {
    return (
      <div className="border-t border-foreground pt-3">
        <div className="label-caps">Focus</div>
        <div className="mt-2 font-mono text-2xl tabular-nums text-[var(--ash)]">
          {fmtCountdown((settings.data?.focus_min ?? 25) * 60)}
        </div>
        <div className="mt-1 text-xs text-muted-foreground">No block running</div>
        <div className="mt-2 flex items-baseline justify-between gap-3 text-xs text-muted-foreground">
          {glyphs}
          {goal && <span className="font-mono tabular-nums">{goal}</span>}
        </div>
      </div>
    );
  }

  const label = isBreak
    ? remaining <= 0
      ? "Break over"
      : timer?.plan && settings.data && timer.plan === settings.data.long_break_min * 60 && settings.data.long_break_min !== settings.data.break_min
        ? "Long break"
        : "Break"
    : !running
      ? "Paused"
      : overtime
        ? "Overtime"
        : "Focus";
  const clock = remaining < 0 ? `+${fmtCountdown(-remaining)}` : fmtCountdown(remaining);
  const what = isBreak ? "Back to work after this" : timer?.item ? (item.data?.title ?? timer.item) : trackName(timer?.track);

  return (
    <Link href="/" className="block border-t border-foreground pt-3">
      <div className="label-caps flex items-center gap-2">
        <span className={cn("h-1.5 w-1.5 bg-foreground", running && "animate-pulse")} />
        {label}
      </div>
      <div className={cn("mt-2 font-mono text-2xl tabular-nums", !running && !isBreak && "text-[var(--graphite)]")}>{clock}</div>
      <div className="mt-1 truncate text-xs text-muted-foreground">{what}</div>
      <div className="mt-2 flex items-baseline justify-between gap-3 text-xs text-muted-foreground">
        {glyphs}
        {goal && <span className="font-mono tabular-nums">{goal}</span>}
      </div>
    </Link>
  );
}

function UserBlock() {
  const router = useRouter();
  const auth = useAuth();
  const logout = useLogout();
  const user = auth.data?.user;
  if (!user) return null;
  const signOut = () =>
    logout.mutate(undefined, {
      onSuccess: () => {
        toast.success("Signed out");
        router.replace("/login/");
      },
      onError: (err) => toast.error(err instanceof Error ? err.message : "Request failed"),
    });
  return (
    <div className="flex items-baseline justify-between gap-3 border-t border-border pt-3 text-sm">
      <span className="truncate font-medium">{user.name}</span>
      <button
        type="button"
        onClick={signOut}
        disabled={logout.isPending}
        className="shrink-0 text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline disabled:opacity-50"
      >
        Sign out
      </button>
    </div>
  );
}

function Brand() {
  return (
    <Link href="/" className="flex items-center gap-3">
      <Mark size={30} />
      <span>
        <Wordmark className="block text-[1.25rem] font-bold leading-none tracking-[-0.04em]" />
        <span className="mt-1 block text-[0.6875rem] uppercase tracking-[0.08em] text-muted-foreground">Index of work</span>
      </span>
    </Link>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [palette, setPalette] = useState(false);
  const [menu, setMenu] = useState(false);
  const today = format(new Date(), "EEE d MMM yyyy");

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <aside className="fixed inset-y-0 left-0 hidden w-[248px] flex-col justify-between border-r border-border px-7 py-8 lg:flex">
        <div className="flex flex-col gap-10">
          <Brand />
          <NavList />
          <button
            type="button"
            onClick={() => setPalette(true)}
            className="flex items-center justify-between border border-border px-3 py-2 text-left text-sm text-muted-foreground transition-colors hover:border-foreground hover:text-foreground"
          >
            Search
            <kbd className="font-mono text-[0.6875rem]">Ctrl K</kbd>
          </button>
        </div>
        <div className="flex flex-col gap-6">
          <TimerBlock />
          <UserBlock />
          <div className="font-mono text-[0.6875rem] uppercase tracking-[0.06em] text-muted-foreground">{today}</div>
        </div>
      </aside>

      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-background px-5 py-3 lg:hidden">
        <Brand />
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setPalette(true)} className="border border-border px-2.5 py-1.5 text-xs">
            Search
          </button>
          <Sheet open={menu} onOpenChange={setMenu}>
            <SheetTrigger asChild>
              <button type="button" aria-label="Open menu" className="border border-border p-1.5">
                <Menu className="size-4" />
              </button>
            </SheetTrigger>
            <SheetContent side="left" className="w-[280px] rounded-none border-r border-foreground p-7">
              <SheetTitle className="sr-only">Menu</SheetTitle>
              <div className="flex h-full flex-col justify-between gap-10">
                <div className="flex flex-col gap-10">
                  <Brand />
                  <NavList onNavigate={() => setMenu(false)} />
                </div>
                <TimerBlock />
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>

      <main className="lg:pl-[248px]">
        <div className="mx-auto w-full max-w-[1320px] px-5 py-10 sm:px-8 lg:px-14 lg:py-14">{children}</div>
      </main>

      <CommandPalette open={palette} onOpenChange={setPalette} />
    </div>
  );
}
