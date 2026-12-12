import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingBlock } from "@/components/swiss";
import { QuizView } from "@/components/quiz/quiz-view";

export const metadata: Metadata = { title: "Quiz" };

export default function QuizPage() {
  return (
    <Suspense fallback={<LoadingBlock rows={6} />}>
      <QuizView />
    </Suspense>
  );
}
