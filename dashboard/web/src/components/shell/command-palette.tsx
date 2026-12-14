"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";
import { TRACKS, pad, quizHref, trackHref, trackName, workHref } from "@/lib/format";
import { useTimerAction, useTopics } from "@/lib/queries";
import { useLiveTimer } from "@/hooks/use-live-timer";
import { NAV } from "./nav";

export function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const router = useRouter();
  const topics = useTopics();
  const { timer } = useLiveTimer();
  const action = useTimerAction();
  const [, setTick] = useState(0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) {
        if (document.fullscreenElement) return;
        e.preventDefault();
        onOpenChange(!open);
        setTick((t) => t + 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  const go = (href: string) => {
    onOpenChange(false);
    router.push(href);
  };

  const run = (label: string, a: Parameters<typeof action.mutate>[0]) => {
    onOpenChange(false);
    action.mutate(a, {
      onSuccess: () => toast(label),
      onError: (err) => toast(err instanceof Error ? err.message : "Timer action failed"),
    });
  };

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Command palette"
      description="Jump to a page, start a block or open a quiz"
      className="rounded-none! border border-foreground sm:max-w-[640px]"
    >
      <Command className="rounded-none">
      <CommandInput placeholder="Type a page, track or topic" />
      <CommandList className="max-h-[420px]">
        <CommandEmpty>No match.</CommandEmpty>
        <CommandGroup heading="Go to">
          {NAV.map((n, i) => (
            <CommandItem key={n.href} value={`page ${n.label}`} onSelect={() => go(n.href)}>
              <span className="w-6 font-mono text-xs text-muted-foreground">{pad(i + 1)}</span>
              {n.label}
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="Focus">
          {timer?.active ? (
            <>
              {timer.phase === "break" ? (
                <CommandItem value="timer end break" onSelect={() => run("Break ended", { action: "stop" })}>
                  End break
                </CommandItem>
              ) : timer.running ? (
                <CommandItem value="timer pause" onSelect={() => run("Block paused", { action: "pause" })}>
                  Pause block
                </CommandItem>
              ) : (
                <CommandItem value="timer resume" onSelect={() => run("Block resumed", { action: "resume" })}>
                  Resume block
                </CommandItem>
              )}
              {timer.phase !== "break" && (
                <CommandItem value="timer stop save" onSelect={() => run("Block saved", { action: "stop" })}>
                  Stop and save block
                </CommandItem>
              )}
            </>
          ) : (
            TRACKS.map((t) => (
              <CommandItem
                key={t.id}
                value={`start block ${t.name}`}
                onSelect={() => run(`Block started · ${t.name}`, { action: "start", body: { track: t.id } })}
              >
                Start block
                <CommandShortcut className="tracking-normal">{t.name}</CommandShortcut>
              </CommandItem>
            ))
          )}
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="Work">
          <CommandItem value="work up next today" onSelect={() => go("/")}>
            Up next
          </CommandItem>
          {TRACKS.map((t) => (
            <CommandItem key={t.id} value={`work ${t.name}`} onSelect={() => go(workHref(t.id))}>
              Work: {t.name}
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandSeparator />
        <CommandGroup heading="Tracks">
          {TRACKS.map((t, i) => (
            <CommandItem key={t.id} value={`track ${t.name}`} onSelect={() => go(trackHref(t.id))}>
              <span className="w-6 font-mono text-xs text-muted-foreground">{pad(i + 1)}</span>
              {t.name}
            </CommandItem>
          ))}
        </CommandGroup>
        {topics.data && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Quizzes">
              {Object.entries(topics.data.tracks).flatMap(([track, list]) =>
                list.map((t) => (
                  <CommandItem key={t.topic} value={`quiz ${trackName(track)} ${t.title} ${t.topic}`} onSelect={() => go(quizHref(t.topic))}>
                    <span className="truncate">{t.title}</span>
                    <CommandShortcut className="tracking-normal">{trackName(track)}</CommandShortcut>
                  </CommandItem>
                )),
              )}
            </CommandGroup>
          </>
        )}
      </CommandList>
      </Command>
    </CommandDialog>
  );
}
