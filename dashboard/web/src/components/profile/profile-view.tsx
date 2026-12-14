"use client";

import { ErrorState, LoadingBlock, PageHeader } from "@/components/swiss";
import { useAuth, useProfile } from "@/lib/queries";
import { AccountSection } from "./account-section";
import { CompaniesSection } from "./companies-section";
import { ProfileCard } from "./profile-card";
import { ResumesSection } from "./resumes-section";

export function ProfileView() {
  const profile = useProfile();
  const auth = useAuth();
  return (
    <>
      <PageHeader
        index={7}
        kicker={profile.data?.name || "Profile"}
        title="Profile"
        description="Who you are on paper, the companies you are talking to and the resumes you send them."
      />
      {profile.isPending ? (
        <LoadingBlock rows={6} />
      ) : profile.isError ? (
        <ErrorState error={profile.error} retry={() => profile.refetch()} />
      ) : (
        <div className="flex flex-col gap-16">
          <ProfileCard profile={profile.data} />
          <CompaniesSection profile={profile.data} />
          <ResumesSection profile={profile.data} />
          <AccountSection key={auth.data?.user?.name ?? ""} user={auth.data?.user ?? null} />
        </div>
      )}
    </>
  );
}
