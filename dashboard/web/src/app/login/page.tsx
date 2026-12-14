import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingBlock } from "@/components/swiss";
import { LoginView } from "@/components/auth/login-view";

export const metadata: Metadata = { title: "Sign in" };

export default function Page() {
  return (
    <Suspense fallback={<LoadingBlock rows={3} />}>
      <LoginView />
    </Suspense>
  );
}
