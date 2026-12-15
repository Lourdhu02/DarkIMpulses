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
import { Building2, ExternalLink, Pencil, Plus, Trash2 } from "lucide-react";
import { EmptyState, Section } from "@/components/swiss";
import { AnimatePresence, Chip, EASE, buttonClass, motion, type Tone } from "@/components/kit";
import { cn } from "@/lib/utils";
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
  textareaClass,
} from "./shared";

const iconButton = "grid size-7 place-items-center rounded-md border border-border text-muted-foreground transition-colors hover:border-foreground hover:text-foreground";
const STATUS_TONE: Record<CompanyStatus, Tone> = {
  interested: "neutral",
  applied: "neutral",
  interviewing: "ocean",
  offer: "ink",
  rejected: "cherry",
  closed: "neutral",
};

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
                    <SelectItem key={s} value={s} className="">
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

export function CompaniesSection({ profile, className }: { profile: Profile; className?: string }) {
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

  const live = profile.companies.filter((c) => c.status === "interviewing" || c.status === "offer").length;

  return (
    <Section
      label="Companies"
      title={`${profile.companies.length} tracked${live ? `, ${live} live` : ""}`}
      className={className}
      actions={
        <button type="button" onClick={() => openEditor(null)} className={buttonClass("solid", "sm")}>
          <Plus className="size-3.5" />
          Add
        </button>
      }
    >
      {profile.companies.length ? (
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 2xl:grid-cols-3">
          <AnimatePresence initial={false}>
            {profile.companies.map((c) => (
              <motion.li
                key={c.id}
                layout
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.25, ease: EASE }}
                className="lift flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-card p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-paper text-graphite">
                      <Building2 className="size-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold">{c.name}</div>
                      <div className="truncate text-xs text-muted-foreground">{c.role || "No role set"}</div>
                    </div>
                  </div>
                  <Chip tone={STATUS_TONE[c.status]}>{STATUS_LABEL[c.status] ?? c.status}</Chip>
                </div>
                {c.note && (
                  <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground" title={c.note}>
                    {c.note}
                  </p>
                )}
                <div className="mt-auto flex items-center justify-between gap-3 border-t border-border pt-3 text-xs">
                  <span className="min-w-0 truncate text-muted-foreground">
                    {c.url ? (
                      <a href={c.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-ocean-deep underline-offset-4 hover:underline">
                        <ExternalLink className="size-3" />
                        {c.url.replace(/^https?:\/\//, "").replace(/\/.*$/, "")}
                      </a>
                    ) : c.updated ? (
                      `Updated ${fmtDate(c.updated)}`
                    ) : (
                      "No link"
                    )}
                  </span>
                  <span className="flex shrink-0 items-center gap-1">
                    <button type="button" onClick={() => openEditor(c)} aria-label={`Edit ${c.name}`} className={iconButton}>
                      <Pencil className="size-3.5" />
                    </button>
                    <button type="button" onClick={() => setDoomed(c)} aria-label={`Delete ${c.name}`} className={cn(iconButton, "hover:border-cherry hover:text-cherry")}>
                      <Trash2 className="size-3.5" />
                    </button>
                  </span>
                </div>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      ) : (
        <EmptyState title="No companies yet">
          <button type="button" onClick={() => openEditor(null)} className={buttonClass("outline", "sm", "mt-1")}>
            Add the first one
          </button>
        </EmptyState>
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
