"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Section, Tag } from "@/components/swiss";
import { useProfileMutation } from "@/lib/queries";
import { fmtDate } from "@/lib/format";
import type { Company, CompanyStatus, Profile } from "@/lib/types";
import {
  dialogClass,
  failToast,
  footerClass,
  inputClass,
  primary,
  secondary,
  selectContent,
  selectTrigger,
  tdClass,
  textareaClass,
  thClass,
} from "./shared";

const STATUSES: CompanyStatus[] = ["interested", "applied", "interviewing", "offer", "rejected", "closed"];
const STATUS_LABEL: Record<CompanyStatus, string> = {
  interested: "Interested",
  applied: "Applied",
  interviewing: "Interviewing",
  offer: "Offer",
  rejected: "Rejected",
  closed: "Closed",
};

type Draft = { name: string; role: string; status: CompanyStatus; url: string; note: string };
const empty: Draft = { name: "", role: "", status: "interested", url: "", note: "" };
const fromCompany = (c: Company): Draft => ({ name: c.name, role: c.role, status: c.status, url: c.url, note: c.note });

function CompanyDialog({
  open,
  company,
  onClose,
}: {
  open: boolean;
  company: Company | null;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<Draft>(company ? fromCompany(company) : empty);
  const save = useProfileMutation();
  const set = (k: keyof Draft) => (v: string) => setDraft((d) => ({ ...d, [k]: v }));

  function submit(ev: React.FormEvent) {
    ev.preventDefault();
    if (!draft.name.trim()) return;
    const body = { ...draft, name: draft.name.trim(), role: draft.role.trim(), url: draft.url.trim(), note: draft.note.trim() };
    save.mutate(
      company
        ? { method: "PUT", path: `/api/profile/companies/${company.id}`, body }
        : { method: "POST", path: "/api/profile/companies", body },
      {
        onSuccess: () => {
          toast.success(company ? `Saved ${body.name}` : `Added ${body.name}`);
          onClose();
        },
        onError: (e) => toast.error(failToast(e)),
      },
    );
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className={dialogClass}>
        <form onSubmit={submit} noValidate className="flex flex-col gap-5">
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold tracking-[-0.01em]">
              {company ? "Edit company" : "Add company"}
            </DialogTitle>
            <DialogDescription>Where you have applied or want to.</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="co-name" className="label-caps">
                Name
              </Label>
              <Input id="co-name" value={draft.name} maxLength={120} autoFocus onChange={(e) => set("name")(e.target.value)} className={inputClass} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="co-role" className="label-caps">
                Role
              </Label>
              <Input id="co-role" value={draft.role} maxLength={120} onChange={(e) => set("role")(e.target.value)} className={inputClass} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="co-status" className="label-caps">
                Status
              </Label>
              <Select value={draft.status} onValueChange={(v) => set("status")(v)}>
                <SelectTrigger id="co-status" className={selectTrigger}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className={selectContent}>
                  {STATUSES.map((s) => (
                    <SelectItem key={s} value={s} className="rounded-none">
                      {STATUS_LABEL[s]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="co-url" className="label-caps">
                URL
              </Label>
              <Input id="co-url" type="url" value={draft.url} maxLength={500} placeholder="https://" onChange={(e) => set("url")(e.target.value)} className={inputClass} />
            </div>
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <Label htmlFor="co-note" className="label-caps">
                Note
              </Label>
              <Textarea id="co-note" value={draft.note} maxLength={2000} onChange={(e) => set("note")(e.target.value)} className={textareaClass} />
            </div>
          </div>
          <DialogFooter className={footerClass}>
            <DialogClose asChild>
              <Button type="button" variant="outline" className={secondary}>
                Cancel
              </Button>
            </DialogClose>
            <Button type="submit" className={primary} disabled={save.isPending || !draft.name.trim()}>
              {save.isPending ? "Saving…" : company ? "Save" : "Add"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function CompaniesSection({ profile }: { profile: Profile }) {
  const [editor, setEditor] = useState<{ open: boolean; company: Company | null; key: number }>({ open: false, company: null, key: 0 });
  const [doomed, setDoomed] = useState<Company | null>(null);
  const del = useProfileMutation();

  const openEditor = (company: Company | null) => setEditor((e) => ({ open: true, company, key: e.key + 1 }));
  const closeEditor = () => setEditor((e) => ({ ...e, open: false }));

  const remove = () => {
    if (!doomed) return;
    del.mutate(
      { method: "DELETE", path: `/api/profile/companies/${doomed.id}` },
      {
        onSuccess: () => {
          toast.success(`Removed ${doomed.name}`);
          setDoomed(null);
        },
        onError: (e) => toast.error(failToast(e)),
      },
    );
  };

  return (
    <Section
      label="Companies"
      title={`${profile.companies.length} tracked`}
      actions={
        <button
          type="button"
          onClick={() => openEditor(null)}
          className="inline-flex h-8 items-center border border-foreground px-3 text-xs font-medium hover:bg-foreground hover:text-background"
        >
          Add
        </button>
      }
    >
      {profile.companies.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[48rem] text-sm">
            <thead>
              <tr>
                <th scope="col" className={thClass}>Name</th>
                <th scope="col" className={thClass}>Role</th>
                <th scope="col" className={thClass}>Status</th>
                <th scope="col" className={thClass}>Link</th>
                <th scope="col" className={thClass}>Note</th>
                <th scope="col" className={thClass}>Updated</th>
                <th scope="col" className={thClass}>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {profile.companies.map((c) => (
                <tr key={c.id}>
                  <td className={`${tdClass} font-medium`}>{c.name}</td>
                  <td className={`${tdClass} text-muted-foreground`}>{c.role || "–"}</td>
                  <td className={tdClass}>
                    <Tag solid={c.status === "offer" || c.status === "interviewing"}>{STATUS_LABEL[c.status] ?? c.status}</Tag>
                  </td>
                  <td className={`${tdClass} max-w-[14rem] truncate font-mono text-xs`}>
                    {c.url ? (
                      <a href={c.url} target="_blank" rel="noreferrer" className="underline-offset-4 hover:underline">
                        {c.url.replace(/^https?:\/\//, "")}
                      </a>
                    ) : (
                      "–"
                    )}
                  </td>
                  <td className={`${tdClass} max-w-[18rem] truncate text-muted-foreground`} title={c.note}>
                    {c.note || "–"}
                  </td>
                  <td className={`${tdClass} whitespace-nowrap tabular-nums text-muted-foreground`}>{c.updated ? fmtDate(c.updated) : "–"}</td>
                  <td className={`${tdClass} whitespace-nowrap text-right`}>
                    <button type="button" onClick={() => openEditor(c)} className="text-xs font-medium underline-offset-4 hover:underline">
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setDoomed(c)}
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
        <p className="text-sm text-muted-foreground">No companies yet. Add the first one.</p>
      )}

      {editor.open && <CompanyDialog key={editor.key} open={editor.open} company={editor.company} onClose={closeEditor} />}

      <Dialog open={!!doomed} onOpenChange={(v) => !v && setDoomed(null)}>
        <DialogContent className={dialogClass}>
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold tracking-[-0.01em]">Delete {doomed?.name}?</DialogTitle>
            <DialogDescription>The row and its note are removed. This cannot be undone.</DialogDescription>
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
