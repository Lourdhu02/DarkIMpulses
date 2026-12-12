"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { format } from "date-fns";
import { Menu } from "lucide-react";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { fmtClock, pad, trackName } from "@/lib/format";
import { useLiveTimer } from "@/hooks/use-live-timer";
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

function TimerBlock() {
  const { timer, elapsed } = useLiveTimer();
  if (!timer?.active) {
    return (
      <div className="border-t border-foreground pt-3">
        <div className="label-caps">Session</div>
        <div className="mt-2 font-mono text-2xl text-[var(--ash)]">00:00:00</div>
        <div className="mt-1 text-xs text-muted-foreground">No session running</div>
      </div>
    );
  }
  return (
    <Link href="/" className="block border-t border-foreground pt-3">
      <div className="label-caps flex items-center gap-2">
        <span className={cn("h-1.5 w-1.5 bg-foreground", timer.running && "animate-pulse")} />
        {timer.running ? "Recording" : "Paused"}
      </div>
      <div className="mt-2 font-mono text-2xl tabular-nums">{fmtClock(elapsed)}</div>
      <div className="mt-1 text-xs text-muted-foreground">{trackName(timer.track)}</div>
    </Link>
  );
}

function Brand() {
  return (
    <Link href="/" className="block">
      <div className="text-[1.375rem] font-bold leading-none tracking-[-0.04em]">Practice</div>
      <div className="mt-1 text-[0.6875rem] uppercase tracking-[0.08em] text-muted-foreground">Index of work</div>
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
