"use client";

import { useSearchParams } from "next/navigation";
import { WorkList } from "./work-list";
import { WorkTrackView } from "./work-track";

export function WorkView() {
  const params = useSearchParams();
  const track = params.get("track") ?? "";
  return track ? <WorkTrackView id={track} /> : <WorkList />;
}
