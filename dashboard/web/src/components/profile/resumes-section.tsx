"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FileText, Trash2, Upload } from "lucide-react";
import { Section } from "@/components/swiss";
import { buttonClass } from "@/components/kit";
import { useProfileMutation } from "@/lib/queries";
import { fmtDate } from "@/lib/format";
import type { Profile, Resume } from "@/lib/types";
import { dialogClass, failToast, footerClass, inputClass, primary, secondary } from "./shared";

const MAX_BYTES = 10 * 1024 * 1024;
const ACCEPT = ".pdf,.docx,.md,.txt";
const EXT = /\.(pdf|docx|md|txt)$/i;

function fmtBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

function readBase64(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read the file"));
    reader.onload = () => {
      const result = String(reader.result ?? "");
      resolve(result.slice(result.indexOf(",") + 1));
    };
    reader.readAsDataURL(file);
  });
}

export function ResumesSection({ profile, className }: { profile: Profile; className?: string }) {
  const [file, setFile] = useState<File | null>(null);
  const [label, setLabel] = useState("");
  const [reading, setReading] = useState(false);
  const [doomed, setDoomed] = useState<Resume | null>(null);
  const [showForm, setShowForm] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const upload = useProfileMutation();
  const del = useProfileMutation();

  const tooBig = !!file && file.size > MAX_BYTES;
  const badType = !!file && !EXT.test(file.name);
  const canUpload = !!file && !tooBig && !badType && !reading && !upload.isPending;

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    if (!file || !canUpload) return;
    setReading(true);
    let data: string;
    try {
      data = await readBase64(file);
    } catch (e) {
      setReading(false);
      toast.error(failToast(e));
      return;
    }
    setReading(false);
    upload.mutate(
      { method: "POST", path: "/api/profile/resumes", body: { filename: file.name, label: label.trim(), data } },
      {
        onSuccess: () => {
          toast.success(`Uploaded ${file.name}`);
          setFile(null);
          setLabel("");
          setShowForm(false);
          if (fileRef.current) fileRef.current.value = "";
        },
        onError: (e) => toast.error(failToast(e)),
      },
    );
  }

  const remove = () => {
    if (!doomed) return;
    del.mutate(
      { method: "DELETE", path: `/api/profile/resumes/${doomed.id}` },
      {
        onSuccess: () => {
          toast.success(`Removed ${doomed.filename}`);
          setDoomed(null);
        },
        onError: (e) => toast.error(failToast(e)),
      },
    );
  };

  return (
    <Section
      label="Resumes"
      title={`${profile.resumes.length} on file`}
      className={className}
      actions={
        <button
          type="button"
          aria-expanded={showForm}
          aria-controls="resume-upload"
          onClick={() => setShowForm((v) => !v)}
          className={buttonClass(showForm ? "outline" : "solid", "sm")}
        >
          {!showForm && <Upload className="size-3.5" />}
          {showForm ? "Close" : "Upload"}
        </button>
      }
    >
      {profile.resumes.length ? (
        <ul className="flex flex-col gap-2">
          {profile.resumes.map((r) => (
            <li key={r.id} className="group flex items-center gap-3 rounded-xl border border-border bg-card p-3 transition-colors hover:border-ocean-line hover:bg-ocean-soft/40">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-paper text-graphite">
                <FileText className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{r.label || r.filename}</span>
                <span className="block truncate font-mono text-xs text-muted-foreground">
                  {r.filename} · {fmtBytes(r.size)} · {fmtDate(r.uploaded)}
                </span>
              </span>
              <a href={`/api/profile/resumes/${r.id}`} target="_blank" rel="noreferrer" aria-label={`Open ${r.label || r.filename}`} className={buttonClass("outline", "sm")}>
                Open
              </a>
              <button
                type="button"
                onClick={() => setDoomed(r)}
                aria-label={`Delete ${r.label || r.filename}`}
                className="grid size-8 place-items-center rounded-lg border border-border text-muted-foreground transition-colors hover:border-cherry hover:text-cherry"
              >
                <Trash2 className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">No resumes yet. Upload a PDF, DOCX, Markdown or text file.</p>
      )}

      {showForm && (
        <form id="resume-upload" onSubmit={submit} noValidate className="mt-6 grid grid-cols-1 gap-4 border-t border-border pt-6 sm:grid-cols-2 sm:items-end">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="resume-file" className="label-caps">
              File
            </Label>
            <Input
              ref={fileRef}
              id="resume-file"
              type="file"
              accept={ACCEPT}
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className={`${inputClass} py-1.5 file:mr-3 file:h-6 file:rounded-md file:border file:border-input file:px-2 file:text-xs`}
            />
            <p className="text-xs text-muted-foreground">
              {file && tooBig
                ? `× ${fmtBytes(file.size)} is over the 10 MB limit.`
                : badType
                  ? "× Only .pdf, .docx, .md or .txt."
                  : "PDF, DOCX, Markdown or text, up to 10 MB."}
            </p>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="resume-label" className="label-caps">
              Label <span className="font-normal normal-case tracking-normal">(optional)</span>
            </Label>
            <Input id="resume-label" value={label} maxLength={80} onChange={(e) => setLabel(e.target.value)} className={inputClass} />
          </div>
          <button
            type="submit"
            disabled={!canUpload}
            className="inline-flex h-9 items-center bg-foreground px-4 text-sm font-medium text-background disabled:opacity-50"
          >
            {reading || upload.isPending ? "Uploading…" : "Upload"}
          </button>
        </form>
      )}

      <Dialog open={!!doomed} onOpenChange={(v) => !v && setDoomed(null)}>
        <DialogContent className={dialogClass}>
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold tracking-[-0.01em]">Delete {doomed?.filename}?</DialogTitle>
            <DialogDescription>The file is removed from disk. This cannot be undone.</DialogDescription>
          </DialogHeader>
          <DialogFooter className={footerClass}>
            <DialogClose asChild>
              <Button type="button" variant="outline" className={secondary}>
                Keep
              </Button>
            </DialogClose>
            <Button type="button" className={primary} disabled={del.isPending} onClick={remove}>
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Section>
  );
}
