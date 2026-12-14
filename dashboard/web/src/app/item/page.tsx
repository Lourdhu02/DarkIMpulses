import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingBlock } from "@/components/swiss";
import { ItemView } from "@/components/item/item-view";

export const metadata: Metadata = { title: "Item" };

export default function Page() {
  return (
    <Suspense fallback={<LoadingBlock rows={6} />}>
      <ItemView />
    </Suspense>
  );
}
