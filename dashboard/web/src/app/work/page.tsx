import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingBlock } from "@/components/swiss";
import { WorkView } from "@/components/work/work-view";

export const metadata: Metadata = { title: "Work" };

export default function Page() {
  return (
    <Suspense fallback={<LoadingBlock rows={6} />}>
      <WorkView />
    </Suspense>
  );
}
