import { format, parseISO } from "date-fns";
import { trackName } from "@/lib/format";
import type { Session } from "@/lib/types";

const cell = (value: unknown) => {
  const s = value === null || value === undefined ? "" : String(value);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function downloadSessionsCsv(rows: Session[], titles: Record<string, string>) {
  const head = ["id", "date", "start", "end", "track", "topic", "topic_title", "minutes", "note", "source"];
  const lines = rows.map((s) =>
    [
      s.id,
      format(parseISO(s.start), "yyyy-MM-dd"),
      s.start,
      s.end,
      trackName(s.track),
      s.topic ?? "",
      s.topic ? (titles[s.topic] ?? "") : "",
      (s.seconds / 60).toFixed(1),
      s.note,
      s.source,
    ]
      .map(cell)
      .join(","),
  );
  const blob = new Blob([[head.join(","), ...lines].join("\r\n") + "\r\n"], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `sessions-${format(new Date(), "yyyy-MM-dd")}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
