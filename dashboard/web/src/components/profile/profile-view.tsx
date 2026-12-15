"use client";

import { useState } from "react";
import { ErrorState, LoadingBlock } from "@/components/swiss";
import { Panel, Stagger, StaggerItem, motion } from "@/components/kit";
import { useAuth, useProfile, useRewards } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { AccountSection } from "./account-section";
import { CompaniesSection } from "./companies-section";
import { Activity, BadgeShelf, CheckIns, StatGrid, TrackProgress, Wallet } from "./hub";
import { ProfileCard } from "./profile-card";
import { ResumesSection } from "./resumes-section";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "career", label: "Career" },
  { id: "account", label: "Account" },
] as const;

type TabId = (typeof TABS)[number]["id"];

function Tabs({ value, onChange, counts }: { value: TabId; onChange: (t: TabId) => void; counts: Partial<Record<TabId, number>> }) {
  return (
    <div role="tablist" aria-label="Profile sections" className="inline-flex rounded-full border border-border bg-card p-1 shadow-card">
      {TABS.map((t) => {
        const active = t.id === value;
        return (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`profile-tab-${t.id}`}
            aria-selected={active}
            aria-controls={`profile-panel-${t.id}`}
            onClick={() => onChange(t.id)}
            className={cn(
              "relative inline-flex h-8 items-center gap-1.5 rounded-full px-4 text-sm font-medium transition-colors",
              active ? "text-background" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {active && <motion.span layoutId="profile-tab-pill" className="absolute inset-0 rounded-full bg-foreground" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
            <span className="relative">{t.label}</span>
            {counts[t.id] !== undefined && (
              <span className={cn("relative font-mono text-[0.6875rem] tabular-nums", active ? "text-background/70" : "text-steel")}>{counts[t.id]}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function ProfileView() {
  const profile = useProfile();
  const rewards = useRewards();
  const auth = useAuth();
  const [tab, setTab] = useState<TabId>("overview");

  if (profile.isPending) {
    return (
      <>
        <h1 className="sr-only">Profile</h1>
        <LoadingBlock rows={6} />
      </>
    );
  }
  if (profile.isError) {
    return (
      <>
        <h1 className="sr-only">Profile</h1>
        <ErrorState error={profile.error} retry={() => profile.refetch()} />
      </>
    );
  }

  const p = profile.data;
  const r = rewards.data;

  return (
    <>
      <h1 className="sr-only">Profile</h1>
      <Stagger className="grid grid-cols-12 gap-5">
        <ProfileCard profile={p} rewards={r} className="col-span-12" />
        {r && <StatGrid rewards={r} className="col-span-12" />}
        <StaggerItem className="col-span-12">
          <Tabs value={tab} onChange={setTab} counts={{ career: p.companies.length + p.resumes.length }} />
        </StaggerItem>
      </Stagger>

      <div role="tabpanel" id={`profile-panel-${tab}`} aria-labelledby={`profile-tab-${tab}`} className="mt-5">
        {tab === "overview" && (
          <Stagger key="overview" className="grid grid-cols-12 gap-5">
            {r ? (
              <BadgeShelf rewards={r} className="col-span-12" />
            ) : rewards.isLoading ? (
              <Panel className="col-span-12">
                <LoadingBlock rows={3} />
              </Panel>
            ) : null}
            <TrackProgress className="col-span-12 xl:col-span-7" />
            {r && <CheckIns rewards={r} className="col-span-12 xl:col-span-5" />}
            <Activity className="col-span-12 xl:col-span-7" />
            {r && <Wallet rewards={r} className="col-span-12 xl:col-span-5" />}
          </Stagger>
        )}
        {tab === "career" && (
          <Stagger key="career" className="grid grid-cols-12 gap-5">
            <StaggerItem className="col-span-12 min-w-0 xl:col-span-8">
              <CompaniesSection profile={p} className="h-full" />
            </StaggerItem>
            <StaggerItem className="col-span-12 min-w-0 xl:col-span-4">
              <ResumesSection profile={p} className="h-full" />
            </StaggerItem>
          </Stagger>
        )}
        {tab === "account" && (
          <Stagger key="account" className="grid grid-cols-12 gap-5">
            <StaggerItem className="col-span-12 xl:col-span-8">
              <AccountSection key={auth.data?.user?.name ?? ""} user={auth.data?.user ?? null} />
            </StaggerItem>
          </Stagger>
        )}
      </div>
    </>
  );
}
