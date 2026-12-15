"use client";

import Link from "next/link";
import { useState } from "react";
import { Briefcase, Code2, GitBranch, Globe, Link as LinkIcon, Mail, MapPin, Pencil, Phone } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useProfileMutation } from "@/lib/queries";
import type { Profile, Rewards } from "@/lib/types";
import { Bar, CountUp, Panel, buttonClass } from "@/components/kit";
import { LevelRing } from "@/components/rewards/parts";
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

const linkClass = "underline-offset-4 hover:underline";
const smallButton = buttonClass("outline", "sm");

const CONTACT_ICON: Record<string, React.ComponentType<{ className?: string }>> = {
  mail: Mail,
  phone: Phone,
  github: GitBranch,
  leetcode: Code2,
  linkedin: Briefcase,
  website: Globe,
  extra: LinkIcon,
};

function ContactRow({ profile }: { profile: Profile }) {
  const items: { key: string; kind: string; href: string; text: string }[] = [
    ...profile.emails.map((e) => ({ key: `mail-${e}`, kind: "mail", href: `mailto:${e}`, text: e })),
    ...(profile.phone ? [{ key: "phone", kind: "phone", href: `tel:${profile.phone.replace(/\s+/g, "")}`, text: profile.phone }] : []),
    ...LINK_KEYS.filter((k) => profile[k]).map((k) => ({ key: k, kind: k, href: profile[k], text: LINK_LABEL[k] })),
    ...profile.links.map((l) => ({ key: `extra-${l.id}`, kind: "extra", href: l.url, text: l.label })),
  ];
  if (!items.length) return <p className="text-sm text-muted-foreground">No contact details yet. Edit the profile to add them.</p>;
  return (
    <ul className="flex flex-wrap gap-2">
      {items.map((i) => {
        const Icon = CONTACT_ICON[i.kind] ?? LinkIcon;
        const external = i.href.startsWith("http");
        return (
          <li key={i.key}>
            <a
              href={i.href}
              target={external ? "_blank" : undefined}
              rel={external ? "noreferrer" : undefined}
              title={external ? bare(i.href) : undefined}
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-xs font-medium transition-colors hover:border-ocean hover:text-ocean-deep"
            >
              <Icon className="size-3.5" />
              {i.text}
            </a>
          </li>
        );
      })}
    </ul>
  );
}

function ViewCard({ profile, rewards, onEdit }: { profile: Profile; rewards?: Rewards; onEdit: () => void }) {
  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:gap-8">
      <div className="flex min-w-0 flex-1 flex-col gap-5 sm:flex-row sm:gap-6">
        <Avatar profile={profile} />
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h2 className="text-[clamp(1.75rem,3vw,2.5rem)] font-semibold leading-[1.05] tracking-[-0.03em]">
                {profile.name || <span className="text-muted-foreground">No name yet</span>}
              </h2>
              {profile.headline && <p className="mt-1.5 text-base leading-snug">{profile.headline}</p>}
              {profile.location && (
                <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                  <MapPin className="size-3.5" />
                  {profile.location}
                </p>
              )}
            </div>
            <button type="button" onClick={onEdit} className={smallButton}>
              <Pencil className="size-3.5" />
              Edit
            </button>
          </div>
          <ContactRow profile={profile} />
          {profile.summary && <p className="max-w-[66ch] text-sm leading-relaxed text-muted-foreground">{profile.summary}</p>}
        </div>
      </div>
      {rewards && (
        <Link
          href="/rewards/"
          className="lift flex shrink-0 items-center gap-4 rounded-xl border border-cherry-line bg-card p-4 lg:w-[300px]"
          aria-label={`Level ${rewards.level.level}, ${rewards.xp} XP. Open rewards`}
        >
          <LevelRing rewards={rewards} size={88} />
          <div className="min-w-0 flex-1">
            <div className="label-caps text-cherry-deep">{rewards.level.title}</div>
            <div className="mt-1 flex items-baseline gap-1">
              <CountUp value={rewards.xp} className="numeral text-3xl" />
              <span className="text-xs font-medium text-muted-foreground">XP</span>
            </div>
            <Bar value={rewards.level.into} max={rewards.level.need} tone="cherry" className="mt-2" label="Progress to next level" />
            <div className="mt-1.5 text-xs text-muted-foreground">
              {rewards.level.to_next} to level {rewards.level.level + 1}
            </div>
          </div>
        </Link>
      )}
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
        <ul className="flex flex-col divide-y divide-border rounded-lg border border-border px-3 text-sm">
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
                className="text-xs font-medium text-muted-foreground underline-offset-4 hover:text-cherry hover:underline disabled:opacity-50"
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
          className={buttonClass("outline", "md")}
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
            <div className="label-caps text-ocean-deep">Editing profile</div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={onDone} disabled={save.isPending} className={smallButton}>
                Cancel
              </button>
              <button
                type="submit"
                disabled={save.isPending}
                className={buttonClass("solid", "sm")}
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
          <span className="text-xs text-cherry-deep" aria-live="polite">
            {dirty ? "Unsaved changes" : ""}
          </span>
        </form>
        <ExtraLinks profile={profile} />
      </div>
    </div>
  );
}

export function ProfileCard({ profile, rewards, className }: { profile: Profile; rewards?: Rewards; className?: string }) {
  const [editing, setEditing] = useState(false);
  return (
    <Panel className={className}>
      {editing ? (
        <EditCard profile={profile} onDone={() => setEditing(false)} />
      ) : (
        <ViewCard profile={profile} rewards={rewards} onEdit={() => setEditing(true)} />
      )}
    </Panel>
  );
}
