import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingBlock } from "@/components/swiss";
import { TrackDetail } from "@/components/tracks/track-detail";

export const metadata: Metadata = { title: "Track" };

export default function Page() {
  return (
    <Suspense fallback={<LoadingBlock rows={6} />}>
      <TrackDetail />
    </Suspense>
  );
}
