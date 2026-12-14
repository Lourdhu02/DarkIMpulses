"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ErrorState, LoadingBlock, Notice } from "@/components/swiss";
import { ApiError } from "@/lib/api";
import { useAuth, useLogin } from "@/lib/queries";

const field = "h-10 rounded-none border-foreground shadow-none";

function safeNext(raw: string | null) {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/login")) return "/";
  return raw;
}

export function LoginView() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const auth = useAuth();
  const login = useLogin();
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [wait, setWait] = useState(0);

  const signedIn = !!auth.data?.user;

  useEffect(() => {
    if (signedIn) router.replace("/");
  }, [signedIn, router]);

  useEffect(() => {
    if (wait <= 0) return;
    const id = window.setTimeout(() => {
      setWait(wait - 1);
      if (wait === 1) setMessage(null);
    }, 1000);
    return () => window.clearTimeout(id);
  }, [wait]);

  if (auth.isPending) return <LoadingBlock rows={3} className="mx-auto max-w-[28rem]" />;
  if (auth.isError) {
    return (
      <div className="mx-auto max-w-[28rem]">
        <ErrorState error={auth.error} retry={() => auth.refetch()} />
      </div>
    );
  }
  if (signedIn) return null;

  const setup = auth.data.setup;
  const title = setup ? "Set a password" : "Sign in";
  const tooShort = setup && password.length > 0 && password.length < 4;
  const canSubmit = !login.isPending && wait <= 0 && password.length >= (setup ? 4 : 1) && (!setup || name.trim().length > 0);

  function submit(ev: React.FormEvent) {
    ev.preventDefault();
    if (!canSubmit) return;
    setMessage(null);
    login.mutate(
      { password, name: setup ? name.trim() : undefined, setup },
      {
        onSuccess: () => {
          toast.success(setup ? "Password set" : "Signed in");
          router.replace(next);
        },
        onError: (err) => {
          const msg = err instanceof Error ? err.message : "Request failed";
          setMessage(msg);
          toast.error(msg);
          if (err instanceof ApiError && err.status === 429) {
            const after = Number(err.body.retry_after);
            setWait(Number.isFinite(after) && after > 0 ? Math.ceil(after) : 60);
          }
          setPassword("");
        },
      },
    );
  }

  return (
    <div className="mx-auto max-w-[28rem]">
      <header className="mb-10">
        <div className="label-caps">{setup ? "First run" : "Account"}</div>
        <h1 className="mt-4 text-[clamp(2rem,4vw,3rem)] font-semibold leading-[0.95] tracking-[-0.035em]">{title}</h1>
        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
          {setup
            ? "No password exists yet. Pick a name and a password of at least 4 characters."
            : "Enter the dashboard password to continue."}
        </p>
      </header>

      <form onSubmit={submit} noValidate className="flex flex-col gap-5">
        {setup && (
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="login-name" className="label-caps">
              Name
            </Label>
            <Input
              id="login-name"
              autoComplete="name"
              autoFocus
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={field}
            />
          </div>
        )}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="login-password" className="label-caps">
            Password
          </Label>
          <Input
            id="login-password"
            type="password"
            autoComplete={setup ? "new-password" : "current-password"}
            autoFocus={!setup}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={tooShort ? true : undefined}
            className={field}
          />
          {tooShort && <p className="text-xs font-semibold">× At least 4 characters.</p>}
        </div>

        {message && (
          <Notice tone="strong" title={wait > 0 ? "Locked" : "Not signed in"}>
            {wait > 0 ? `Too many failed logins. Try again in ${wait} s.` : message}
          </Notice>
        )}

        <div className="flex items-center gap-3 border-t border-foreground pt-5">
          <Button type="submit" className="h-10 rounded-none px-5" disabled={!canSubmit}>
            {login.isPending ? "Checking…" : wait > 0 ? `Wait ${wait} s` : setup ? "Create" : "Sign in"}
          </Button>
          {!setup && (
            <span className="text-xs text-muted-foreground">Forgot it? Run python dashboard/app.py set-password.</span>
          )}
        </div>
      </form>
    </div>
  );
}
