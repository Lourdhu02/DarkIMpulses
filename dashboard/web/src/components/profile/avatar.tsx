"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { useProfileMutation } from "@/lib/queries";
import type { Profile } from "@/lib/types";
import { cn } from "@/lib/utils";
import { failToast } from "./shared";

const MAX_BYTES = 2 * 1024 * 1024;
const SIDE = 512;
const ACCEPT = ".png,.jpg,.jpeg,.webp";
const EXT = /\.(png|jpe?g|webp)$/i;

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  return parts
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("");
}

function loadImage(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not read the picture"));
    img.src = url;
  });
}

async function cropSquare(file: File) {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    if (!side) throw new Error("Could not read the picture");
    const canvas = document.createElement("canvas");
    canvas.width = SIDE;
    canvas.height = SIDE;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not crop the picture");
    ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, SIDE, SIDE);
    const png = /\.png$/i.test(file.name) || file.type === "image/png";
    const dataUrl = png ? canvas.toDataURL("image/png") : canvas.toDataURL("image/jpeg", 0.9);
    const data = dataUrl.slice(dataUrl.indexOf(",") + 1);
    const padding = data.endsWith("==") ? 2 : data.endsWith("=") ? 1 : 0;
    const bytes = Math.floor((data.length * 3) / 4) - padding;
    return { filename: png ? "avatar.png" : "avatar.jpg", data, bytes };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function AvatarImage({ profile, className }: { profile: Profile; className?: string }) {
  const base = "flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-foreground text-background";
  if (profile.avatar) {
    return (
      <Image
        src={profile.avatar}
        alt={profile.name ? `Picture of ${profile.name}` : "Profile picture"}
        width={112}
        height={112}
        unoptimized
        className={cn(base, "object-cover", className)}
      />
    );
  }
  const text = initials(profile.name);
  return (
    <div aria-hidden className={cn(base, "select-none font-semibold tracking-[-0.02em]", text.length > 1 ? "text-4xl" : "text-5xl", className)}>
      {text}
    </div>
  );
}

export function Avatar({ profile, editable }: { profile: Profile; editable?: boolean }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [cropping, setCropping] = useState(false);
  const save = useProfileMutation();
  const busy = cropping || save.isPending;

  async function pick(file: File | null) {
    if (fileRef.current) fileRef.current.value = "";
    if (!file) return;
    setError(null);
    if (!EXT.test(file.name)) {
      setError("× Only .png, .jpg or .webp.");
      return;
    }
    setCropping(true);
    let cropped: Awaited<ReturnType<typeof cropSquare>>;
    try {
      cropped = await cropSquare(file);
    } catch (e) {
      setCropping(false);
      setError(`× ${failToast(e)}`);
      return;
    }
    setCropping(false);
    if (cropped.bytes > MAX_BYTES) {
      setError(`× ${(cropped.bytes / (1024 * 1024)).toFixed(1)} MB after the crop, over the 2 MB limit.`);
      return;
    }
    save.mutate(
      { method: "POST", path: "/api/profile/avatar", body: { filename: cropped.filename, data: cropped.data } },
      { onSuccess: () => toast.success("Picture saved"), onError: (e) => toast.error(failToast(e)) },
    );
  }

  function remove() {
    setError(null);
    save.mutate(
      { method: "DELETE", path: "/api/profile/avatar" },
      { onSuccess: () => toast.success("Picture removed"), onError: (e) => toast.error(failToast(e)) },
    );
  }

  if (!editable) return <AvatarImage profile={profile} />;

  return (
    <div className="flex w-28 shrink-0 flex-col gap-2">
      <button
        type="button"
        disabled={busy}
        onClick={() => fileRef.current?.click()}
        aria-label="Change picture"
        className="group relative block h-28 w-28 overflow-hidden rounded-2xl disabled:opacity-50"
      >
        <AvatarImage profile={profile} />
        <span className="absolute inset-0 hidden items-center justify-center bg-background/85 text-xs font-medium group-hover:flex group-focus-visible:flex">
          Change
        </span>
      </button>
      <input
        ref={fileRef}
        type="file"
        accept={ACCEPT}
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => pick(e.target.files?.[0] ?? null)}
      />
      <div className="flex flex-col gap-1 text-xs">
        <button type="button" disabled={busy} onClick={() => fileRef.current?.click()} className="text-left font-medium text-ocean-deep underline-offset-4 hover:underline disabled:opacity-50">
          {busy ? "Saving…" : "Change picture"}
        </button>
        {profile.avatar && (
          <button type="button" disabled={busy} onClick={remove} className="text-left text-muted-foreground underline-offset-4 hover:text-cherry hover:underline disabled:opacity-50">
            Remove picture
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="text-xs text-cherry-deep">
          {error}
        </p>
      )}
    </div>
  );
}
