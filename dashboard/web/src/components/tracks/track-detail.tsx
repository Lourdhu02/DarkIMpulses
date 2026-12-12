"use client";

import { useSearchParams } from "next/navigation";
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
} from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { INK, MIST } from "@/components/charts/theme";
import {
  EmptyState,
  ErrorState,
  KeyValue,
  LoadingBlock,
  Meter,
  PageHeader,
  Section,
  StatusMark,
  Stat,
} from "@/components/swiss";
import { useTrack } from "@/lib/queries";
import { PracticeLog } from "@/components/practice/practice-log";
import {
  TRACKS,
  fmtDate,
  fmtDateTime,
  fmtDuration,
  fmtHours,
  pad,
  trackName,
} from "@/lib/format";
import type { Phase, TopicView, TrackSummary } from "@/lib/types";
import { TopicAction, fmtScore, isLocked } from "./topic-action";

const back = { href: "/tracks/", label: "Tracks" };
const radarConfig = {
  mastery: { label: "Passed", color: INK },
} satisfies ChartConfig;

const phasePct = (p: Phase) =>
  p.total ? Math.round((100 * p.passed) / p.total) : 0;

function SkillRadar({ phases }: { phases: Phase[] }) {
  if (phases.length < 3) {
    return (
      <ul className="flex flex-col gap-4">
        {phases.map((p) => (
          <li key={p.name} className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between text-sm">
              <span>{p.name}</span>
              <span className="font-mono tabular-nums">{phasePct(p)}%</span>
            </div>
            <Meter value={p.passed} max={p.total} thick />
          </li>
        ))}
      </ul>
    );
  }
  const data = phases.map((p) => ({
    phase: p.name.split(" · ")[0],
    full: p.name,
    mastery: phasePct(p),
    passed: p.passed,
    total: p.total,
  }));
  return (
    <ChartContainer
      config={radarConfig}
      className="mx-auto aspect-square max-h-[360px] w-full"
    >
      <RadarChart data={data} outerRadius="70%">
        <PolarGrid stroke={MIST} />
        <PolarRadiusAxis
          domain={[0, 100]}
          tick={false}
          axisLine={false}
          tickCount={5}
        />
        <PolarAngleAxis
          dataKey="phase"
          tick={{ fontSize: 11, fill: "#6b6b6b" }}
        />
        <ChartTooltip
          content={
            <ChartTooltipContent
              className="rounded-none border-foreground shadow-none"
              hideIndicator
              formatter={(value, _name, item) => (
                <span className="flex w-full justify-between gap-4">
                  <span className="text-muted-foreground">
                    {item.payload.full}: {item.payload.passed} of{" "}
                    {item.payload.total} passed
                  </span>
                  <span className="font-mono tabular-nums">
                    {Number(value)}%
                  </span>
                </span>
              )}
            />
          }
        />
        <Radar
          dataKey="mastery"
          stroke={INK}
          strokeWidth={1.5}
          fill={INK}
          fillOpacity={0.12}
          dot={false}
          isAnimationActive={false}
        />
      </RadarChart>
    </ChartContainer>
  );
}

function stateNote(x: TopicView) {
  if (isLocked(x.locked_until))
    return `Locked until ${fmtDateTime(x.locked_until as string)}`;
  if (x.recheck_on && (x.status === "passed" || x.status === "recheck_due"))
    return `Re-check ${fmtDate(x.recheck_on)}`;
  return "—";
}

function PhaseTable({ phase, index }: { phase: Phase; index: number }) {
  const topics = phase.topics ?? [];
  return (
    <Section
      label={`${pad(index + 1)} ${phase.name}`}
      title={`${phase.passed} of ${phase.total} passed`}
      actions={
        <span className="font-mono text-xs tabular-nums">
          {phasePct(phase)}%
        </span>
      }
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-[820px] border-collapse text-sm">
          <thead className="border-b border-foreground">
            <tr className="text-left">
              <th scope="col" className="label-caps w-10 pb-2 font-normal">
                #
              </th>
              <th scope="col" className="label-caps pb-2 font-normal">
                Topic
              </th>
              <th scope="col" className="label-caps pb-2 pl-4 font-normal">
                Status
              </th>
              <th
                scope="col"
                className="label-caps pb-2 pl-4 text-right font-normal"
              >
                Best
              </th>
              <th
                scope="col"
                className="label-caps pb-2 pl-4 text-right font-normal"
              >
                Last
              </th>
              <th
                scope="col"
                className="label-caps pb-2 pl-4 text-right font-normal"
              >
                Attempts
              </th>
              <th
                scope="col"
                className="label-caps pb-2 pl-4 text-right font-normal"
              >
                Studied
              </th>
              <th
                scope="col"
                className="label-caps hidden pb-2 pl-4 font-normal xl:table-cell"
              >
                Re-check / lock
              </th>
              <th scope="col" className="pb-2 pl-4">
                <span className="sr-only">Quiz</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {topics.map((x) => (
              <tr
                key={x.topic}
                className="border-b border-border align-middle hover:bg-[var(--paper)]"
              >
                <td className="py-3 font-mono text-xs text-muted-foreground">
                  {pad(x.order)}
                </td>
                <td className="py-3">
                  <div className="font-medium">{x.title}</div>
                  <div className="mt-0.5 text-xs text-muted-foreground">
                    {[
                      x.plan_ref,
                      `${x.draw} of ${x.questions} questions`,
                      `${x.time_limit_min} min`,
                      `pass ${x.pass_mark}%`,
                      `est ${x.est_hours} h`,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </div>
                </td>
                <td className="py-3 pl-4">
                  <StatusMark status={x.status} />
                </td>
                <td className="py-3 pl-4 text-right font-semibold tabular-nums">
                  {fmtScore(x.best)}
                </td>
                <td className="py-3 pl-4 text-right tabular-nums">
                  {fmtScore(x.last_score)}
                </td>
                <td className="py-3 pl-4 text-right tabular-nums">
                  {x.attempts}
                </td>
                <td className="py-3 pl-4 text-right tabular-nums">
                  {x.seconds ? fmtDuration(x.seconds) : "—"}
                </td>
                <td className="hidden py-3 pl-4 text-xs whitespace-nowrap text-muted-foreground xl:table-cell">
                  {stateNote(x)}
                </td>
                <td className="py-3 pl-4 text-right">
                  <TopicAction topic={x} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  );
}

function Detail({ t }: { t: TrackSummary }) {
  const name = trackName(t.track);
  const remaining = t.total - t.passed;
  return (
    <>
      <PageHeader
        index={2}
        back={back}
        title={name}
        description={
          t.total
            ? `${t.passed} of ${t.total} topics passed, ${remaining} to go. ${fmtHours(t.hours)} studied of ${t.est_hours} h estimated.`
            : "No quiz banks in this track yet."
        }
      />
      {t.total === 0 ? (
        <>
          <EmptyState title="No topics in this track yet">
            Add a bank at{" "}
            <span className="font-mono text-xs">
              quiz/banks/{t.track}/&lt;NN&gt;-&lt;slug&gt;.json
            </span>
            . The format is described in quiz/SCHEMA.md; check it with{" "}
            <span className="font-mono text-xs">
              python quiz/validate.py quiz/banks/{t.track}
            </span>
            .
          </EmptyState>
          <div className="mt-16 grid grid-cols-12">
            <PracticeLog track={t.track} />
          </div>
        </>
      ) : (
        <div className="flex flex-col gap-16">
          <div className="grid grid-cols-12 gap-x-6 gap-y-12">
            <div className="col-span-12 flex flex-col gap-10 border-t border-foreground pt-4 lg:col-span-5">
              <div className="flex flex-col gap-4">
                <Stat
                  label="Mastery"
                  value={Math.round(t.mastery)}
                  unit="%"
                  size="xl"
                />
                <Meter value={t.passed} max={t.total} thick className="h-3" />
              </div>
              <div className="grid grid-cols-2 gap-6">
                <Stat
                  label="Passed"
                  value={t.passed}
                  unit={`of ${t.total}`}
                  size="md"
                />
                <Stat
                  label="Hours"
                  value={t.hours.toFixed(1)}
                  unit={`of ${t.est_hours} h`}
                  size="md"
                />
              </div>
              <KeyValue
                items={[
                  ["Questions in banks", t.questions ?? "—"],
                  ["Phases", t.phases.length],
                  ["Next topic", t.next ? t.next.title : "Every topic passed"],
                ]}
              />
            </div>
            <div className="col-span-12 border-t border-foreground pt-4 lg:col-span-7">
              <div className="mb-6 flex items-baseline gap-4">
                <h2 className="label-caps text-foreground">Skill radar</h2>
                <span className="text-sm text-muted-foreground">
                  Share of topics passed per phase
                </span>
              </div>
              <SkillRadar phases={t.phases} />
            </div>
          </div>
          <div className="grid grid-cols-12">
            <PracticeLog track={t.track} />
          </div>
          {t.phases.map((p, i) => (
            <PhaseTable key={p.name + i} phase={p} index={i} />
          ))}
        </div>
      )}
    </>
  );
}

export function TrackDetail() {
  const params = useSearchParams();
  const name = params.get("name") ?? "";
  const known = TRACKS.some((t) => t.id === name);
  const track = useTrack(known ? name : "");

  if (!known) {
    return (
      <>
        <PageHeader index={2} back={back} title="Unknown track" />
        <ErrorState
          error={
            new Error(
              name
                ? `There is no track called "${name}".`
                : "No track was given in the address.",
            )
          }
        />
      </>
    );
  }
  if (track.isLoading) {
    return (
      <>
        <PageHeader index={2} back={back} title={trackName(name)} />
        <LoadingBlock rows={6} />
      </>
    );
  }
  if (track.error || !track.data) {
    return (
      <>
        <PageHeader index={2} back={back} title={trackName(name)} />
        <ErrorState error={track.error} retry={() => track.refetch()} />
      </>
    );
  }
  return <Detail t={track.data} />;
}
