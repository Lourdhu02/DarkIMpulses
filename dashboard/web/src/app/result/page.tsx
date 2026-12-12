import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingBlock } from "@/components/swiss";
import { ResultView } from "@/components/result/result-view";

export const metadata: Metadata = { title: "Result" };

export default function ResultPage() {
  return (
    <Suspense fallback={<LoadingBlock rows={6} />}>
      <ResultView />
    </Suspense>
  );
}
