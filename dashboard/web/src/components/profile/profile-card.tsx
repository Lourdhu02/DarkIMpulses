"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useProfileMutation } from "@/lib/queries";
import type { Profile } from "@/lib/types";
import { Avatar } from "./avatar";
import { AreaField, TextField, failToast, inputClass } from "./shared";

type Draft = {
  name: string;
  headline: string;
  location: string;
  phone: string;
  emails: string;
  summary: string;
  github: string;
  leetcode: string;
  linkedin: string;
  website: string;
};

const LINK_KEYS = ["github", "leetcode", "linkedin", "website"] as const;
const LINK_LABEL: Record<(typeof LINK_KEYS)[number], string> = {
  github: "GitHub",
  leetcode: "LeetCode",
  linkedin: "LinkedIn",
  website: "Website",
};

const fromProfile = (p: Profile): Draft => ({
  name: p.name,
  headline: p.headline,
  location: p.location,
  phone: p.phone,
  emails: p.emails.join("\n"),
  summary: p.summary,
  github: p.github,
  leetcode: p.leetcode,
  linkedin: p.linkedin,
  website: p.website,
});

const same = (a: Draft, b: Draft) => (Object.keys(a) as (keyof Draft)[]).every((k) => a[k] === b[k]);

const bare = (url: string) => url.replace(/^https?:\/\//, "").replace(/\/$/, "");

const titleClass = "text-[clamp(2.5rem,5vw,4.5rem)] font-semibold leading-[0.95] tracking-[-0.035em]";
const linkClass = "underline-offset-4 hover:underline";
const smallButton = "inline-flex h-8 items-center border border-foreground px-3 text-xs font-medium hover:bg-foreground hover:text-background disabled:opacity-50";

function ContactRow({ profile }: { profile: Profile }) {
  const items: { key: string; href: string; text: string }[] = [
    ...profile.emails.map((e) => ({ key: `mail-${e}`, href: `mailto:${e}`, text: e })),
    ...(profile.phone ? [{ key: "phone", href: `tel:${profile.phone.replace(/\s+/g, "")}`, text: profile.phone }] : []),
    ...LINK_KEYS.filter((k) => profile[k]).map((k) => ({ key: k, href: profile[k], text: LINK_LABEL[k] })),
    ...profile.links.map((l) => ({ key: `extra-${l.id}`, href: l.url, text: l.label })),
  ];
  if (!items.length) return <p className="text-sm text-muted-foreground">No contact details yet.</p>;
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
      {items.map((i) => (
        <li key={i.key}>
          <a
            href={i.href}
            target={i.href.startsWith("http") ? "_blank" : undefined}
            rel={i.href.startsWith("http") ? "noreferrer" : undefined}
            title={i.href.startsWith("http") ? bare(i.href) : undefined}
            className={linkClass}
          >
            {i.text}
          </a>
        </li>
      ))}
    </ul>
  );
}

function ViewCard({ profile, onEdit }: { profile: Profile; onEdit: () => void }) {
  return (
    <div className="flex flex-col gap-6 sm:flex-row sm:gap-8">
      <Avatar profile={profile} />
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <div className="flex items-start justify-between gap-6">
          <h2 className={titleClass}>{profile.name || <span className="text-muted-foreground">No name yet</span>}</h2>
          <button type="button" onClick={onEdit} className={smallButton}>
            Edit
          </button>
        </div>
        {(profile.headline || profile.location) && (
          <div className="flex flex-col gap-1">
            {profile.headline && <p className="text-lg leading-snug">{profile.headline}</p>}
            {profile.location && <p className="text-sm text-muted-foreground">{profile.location}</p>}
          </div>
        )}
        <ContactRow profile={profile} />
        {profile.summary && <p className="max-w-[62ch] text-[0.9375rem] leading-relaxed text-muted-foreground">{profile.summary}</p>}
      </div>
    </div>
  );
}

function ExtraLinks({ profile }: { profile: Profile }) {
  const [label, setLabel] = useState("");
  const [url, setUrl] = useState("");
  const extra = useProfileMutation();

  function add(ev: React.FormEvent) {
    ev.preventDefault();
    if (!label.trim() || !url.trim()) return;
    extra.mutate(
      { method: "POST", path: "/api/profile/links", body: { label: label.trim(), url: url.trim() } },
      {
        onSuccess: () => {
          toast.success("Link added");
          setLabel("");
          setUrl("");
        },
        onError: (e) => toast.error(failToast(e)),
      },
    );
  }

  const remove = (id: string, name: string) =>
    extra.mutate(
      { method: "DELETE", path: `/api/profile/links/${id}` },
      { onSuccess: () => toast.success(`Removed ${name}`), onError: (e) => toast.error(failToast(e)) },
    );

  return (
    <div className="flex flex-col gap-4">
      <div className="label-caps">Extra links</div>
      {profile.links.length ? (
        <ul className="flex flex-col divide-y divide-border border-y border-border text-sm">
          {profile.links.map((l) => (
            <li key={l.id} className="flex items-center gap-4 py-2">
              <span className="w-32 shrink-0 truncate font-medium">{l.label}</span>
              <a href={l.url} target="_blank" rel="noreferrer" className={`min-w-0 flex-1 truncate font-mono text-xs ${linkClass}`}>
                {l.url}
              </a>
              <button
                type="button"
                disabled={extra.isPending}
                onClick={() => remove(l.id, l.label)}
                className="text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline disabled:opacity-50"
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">No extra links yet.</p>
      )}
      <form onSubmit={add} noValidate className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_2fr_auto] sm:items-end">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="link-new-label" className="label-caps">
            Label
          </Label>
          <Input id="link-new-label" value={label} maxLength={80} onChange={(e) => setLabel(e.target.value)} className={inputClass} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="link-new-url" className="label-caps">
            URL
          </Label>
          <Input id="link-new-url" type="url" value={url} maxLength={500} placeholder="https://" onChange={(e) => setUrl(e.target.value)} className={inputClass} />
        </div>
        <button
          type="submit"
          disabled={extra.isPending || !label.trim() || !url.trim()}
          className="inline-flex h-9 items-center border border-foreground px-4 text-sm font-medium disabled:opacity-50"
        >
          Add link
        </button>
      </form>
    </div>
  );
}

function EditCard({ profile, onDone }: { profile: Profile; onDone: () => void }) {
  const initial = fromProfile(profile);
  const [draft, setDraft] = useState<Draft>(initial);
  const save = useProfileMutation();
  const dirty = !same(draft, initial);
  const set = (k: keyof Draft) => (v: string) => setDraft((d) => ({ ...d, [k]: v }));

  function submit(ev: React.FormEvent) {
    ev.preventDefault();
    if (!dirty) {
      onDone();
      return;
    }
    const emails = draft.emails
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    save.mutate(
      {
        method: "PUT",
        path: "/api/profile",
        body: {
          name: draft.name.trim(),
          headline: draft.headline.trim(),
          location: draft.location.trim(),
          phone: draft.phone.trim(),
          emails,
          summary: draft.summary.trim(),
          github: draft.github.trim(),
          leetcode: draft.leetcode.trim(),
          linkedin: draft.linkedin.trim(),
          website: draft.website.trim(),
        },
      },
      {
        onSuccess: () => {
          toast.success("Profile saved");
          onDone();
        },
        onError: (e) => toast.error(failToast(e)),
      },
    );
  }

  return (
    <div className="flex flex-col gap-6 sm:flex-row sm:gap-8">
      <Avatar profile={profile} editable />
      <div className="flex min-w-0 flex-1 flex-col gap-10">
        <form onSubmit={submit} noValidate className="flex flex-col gap-6">
          <div className="flex items-center justify-between gap-6">
            <div className="label-caps">Editing</div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={onDone} disabled={save.isPending} className={smallButton}>
                Cancel
              </button>
              <button
                type="submit"
                disabled={save.isPending}
                className="inline-flex h-8 items-center bg-foreground px-3 text-xs font-medium text-background disabled:opacity-50"
              >
                {save.isPending ? "Saving…" : "Save"}
              </button>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <TextField id="id-name" label="Name" value={draft.name} onChange={set("name")} autoComplete="name" />
            <TextField id="id-headline" label="Headline" value={draft.headline} onChange={set("headline")} optional />
            <TextField id="id-location" label="Location" value={draft.location} onChange={set("location")} optional />
            <TextField id="id-phone" label="Phone" value={draft.phone} onChange={set("phone")} optional autoComplete="tel" />
            <AreaField id="id-emails" label="Emails" value={draft.emails} onChange={set("emails")} optional hint="One per line." maxLength={1000} />
            <AreaField id="id-summary" label="Summary" value={draft.summary} onChange={set("summary")} optional />
            {LINK_KEYS.map((k) => (
              <TextField
                key={k}
                id={`link-${k}`}
                label={LINK_LABEL[k]}
                value={draft[k]}
                onChange={set(k)}
                type="url"
                optional
                placeholder="https://"
                maxLength={500}
              />
            ))}
          </div>
          <span className="text-xs text-muted-foreground" aria-live="polite">
            {dirty ? "Unsaved changes" : ""}
          </span>
        </form>
        <ExtraLinks profile={profile} />
      </div>
    </div>
  );
}

export function ProfileCard({ profile }: { profile: Profile }) {
  const [editing, setEditing] = useState(false);
  return (
    <section className="border-t border-foreground pt-6">
      {editing ? <EditCard profile={profile} onDone={() => setEditing(false)} /> : <ViewCard profile={profile} onEdit={() => setEditing(true)} />}
    </section>
  );
}
