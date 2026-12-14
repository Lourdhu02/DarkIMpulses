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
import { Section } from "@/components/swiss";
import { useProfileMutation } from "@/lib/queries";
import { fmtDate } from "@/lib/format";
import type { Profile, Resume } from "@/lib/types";
import { dialogClass, failToast, footerClass, inputClass, primary, secondary, tdClass, thClass } from "./shared";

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

export function ResumesSection({ profile }: { profile: Profile }) {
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
      actions={
        <button
          type="button"
          aria-expanded={showForm}
          aria-controls="resume-upload"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex h-8 items-center border border-foreground px-3 text-xs font-medium hover:bg-foreground hover:text-background"
        >
          {showForm ? "Close" : "Upload"}
        </button>
      }
    >
      {profile.resumes.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[36rem] text-sm">
            <thead>
              <tr>
                <th scope="col" className={thClass}>Label</th>
                <th scope="col" className={thClass}>File</th>
                <th scope="col" className={`${thClass} text-right`}>Size</th>
                <th scope="col" className={thClass}>Uploaded</th>
                <th scope="col" className={thClass}>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {profile.resumes.map((r) => (
                <tr key={r.id}>
                  <td className={`${tdClass} font-medium`}>{r.label || "–"}</td>
                  <td className={`${tdClass} font-mono text-xs`}>{r.filename}</td>
                  <td className={`${tdClass} text-right tabular-nums text-muted-foreground`}>{fmtBytes(r.size)}</td>
                  <td className={`${tdClass} whitespace-nowrap tabular-nums text-muted-foreground`}>{fmtDate(r.uploaded)}</td>
                  <td className={`${tdClass} whitespace-nowrap text-right`}>
                    <a
                      href={`/api/profile/resumes/${r.id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs font-medium underline-offset-4 hover:underline"
                    >
                      Open
                    </a>
                    <button
                      type="button"
                      onClick={() => setDoomed(r)}
                      className="ml-3 text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">No resumes yet.</p>
      )}

      {showForm && (
        <form id="resume-upload" onSubmit={submit} noValidate className="mt-6 grid grid-cols-1 gap-4 border-t border-border pt-6 sm:grid-cols-[2fr_1fr_auto] sm:items-end">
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
              className={`${inputClass} py-1.5 file:mr-3 file:h-6 file:border file:border-foreground file:px-2 file:text-xs`}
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
