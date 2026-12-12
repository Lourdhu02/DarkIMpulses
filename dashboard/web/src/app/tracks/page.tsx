import type { Metadata } from "next";
import { TracksView } from "@/components/tracks/tracks-view";

export const metadata: Metadata = { title: "Tracks" };

export default function Page() {
  return <TracksView />;
}
