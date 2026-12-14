"use client";

import { useState } from "react";
import { Collapsible } from "radix-ui";
import { toast } from "sonner";
import { useAccountMutation } from "@/lib/queries";
import type { User } from "@/lib/types";
import { cn } from "@/lib/utils";
import { SaveRow, TextField, failToast } from "./shared";

export function AccountSection({ user }: { user: User | null }) {
  const [open, setOpen] = useState(false);
  const initialName = user?.name ?? "";
  const [name, setName] = useState(initialName);
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const rename = useAccountMutation();
  const change = useAccountMutation();

  const nameDirty = name.trim() !== initialName && name.trim().length > 0;
  const mismatch = confirm.length > 0 && confirm !== password;
  const tooShort = password.length > 0 && password.length < 4;
  const pwReady = current.length > 0 && password.length >= 4 && confirm === password;

  function saveName(ev: React.FormEvent) {
    ev.preventDefault();
    if (!nameDirty) return;
    rename.mutate(
      { path: "/api/account", method: "PUT", body: { name: name.trim() } },
      { onSuccess: () => toast.success("Name saved"), onError: (e) => toast.error(failToast(e)) },
    );
  }

  function savePassword(ev: React.FormEvent) {
    ev.preventDefault();
    if (!pwReady) return;
    change.mutate(
      { path: "/api/account/password", method: "POST", body: { current, password } },
      {
        onSuccess: () => {
          toast.success("Password changed");
          setCurrent("");
          setPassword("");
          setConfirm("");
        },
        onError: (e) => toast.error(failToast(e)),
      },
    );
  }

  return (
    <Collapsible.Root open={open} onOpenChange={setOpen} className="border-t border-foreground">
      <Collapsible.Trigger
        className={cn(
          "flex w-full items-baseline justify-between gap-4 py-4 text-left hover:bg-[var(--paper)]",
          open && "bg-[var(--paper)]",
        )}
      >
        <span className="flex items-baseline gap-4">
          <span className="label-caps text-foreground">Account</span>
          <span className="text-sm text-muted-foreground">Sign-in name and password</span>
        </span>
        <span aria-hidden className="font-mono text-sm">
          {open ? "–" : "+"}
        </span>
      </Collapsible.Trigger>
      <Collapsible.Content className="grid grid-cols-1 gap-12 pb-6 pt-4 lg:grid-cols-2">
        <form onSubmit={saveName} noValidate className="flex flex-col gap-5">
          <TextField id="acct-name" label="Display name" value={name} onChange={setName} autoComplete="nickname" maxLength={80} />
          <SaveRow pending={rename.isPending} dirty={nameDirty} label="Save name" onReset={() => setName(initialName)} />
        </form>

        <form onSubmit={savePassword} noValidate className="flex flex-col gap-5">
          <TextField
            id="acct-current"
            label="Current password"
            type="password"
            value={current}
            onChange={setCurrent}
            autoComplete="current-password"
          />
          <TextField
            id="acct-new"
            label="New password"
            type="password"
            value={password}
            onChange={setPassword}
            autoComplete="new-password"
            hint={tooShort ? "× At least 4 characters." : "At least 4 characters."}
          />
          <TextField
            id="acct-confirm"
            label="Confirm new password"
            type="password"
            value={confirm}
            onChange={setConfirm}
            autoComplete="new-password"
            hint={mismatch ? "× Does not match." : undefined}
          />
          <SaveRow pending={change.isPending} dirty={pwReady} label="Change password" />
        </form>
      </Collapsible.Content>
    </Collapsible.Root>
  );
}
