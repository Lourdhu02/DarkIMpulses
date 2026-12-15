"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight, Eye, EyeOff, Lock } from "lucide-react";
import { toast } from "sonner";
import { Mark } from "@/components/brand/mark";
import { Wordmark } from "@/components/brand/wordmark";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Reveal, buttonClass } from "@/components/kit";
import { ErrorState, LoadingBlock, Notice } from "@/components/swiss";
import { ApiError } from "@/lib/api";
import { useAuth, useLogin } from "@/lib/queries";

const field = "h-11 border-input bg-card px-3.5 shadow-none transition-colors hover:border-ash focus-visible:border-ocean";

function safeNext(raw: string | null) {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/login")) return "/";
  return raw;
}

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div className="dot-grid grid min-h-dvh place-items-center px-4 py-10">
      <Reveal className="w-full max-w-[26rem]">
        <div className="mb-7 flex flex-col items-center gap-3 text-center">
          <Mark size={52} className="text-foreground" />
          <Wordmark className="text-xl tracking-[-0.02em]" />
        </div>
        {children}
      </Reveal>
    </div>
  );
}

export function LoginView() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const auth = useAuth();
  const login = useLogin();
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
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

  if (auth.isPending)
    return (
      <Frame>
        <div className="surface p-6 sm:p-8">
          <LoadingBlock rows={3} />
        </div>
      </Frame>
    );
  if (auth.isError) {
    return (
      <Frame>
        <ErrorState error={auth.error} retry={() => auth.refetch()} />
      </Frame>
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
    <Frame>
      <div className="surface p-6 shadow-lift sm:p-8">
        <header className="mb-6">
          <div className="label-caps flex items-center gap-2">
            <Lock className="size-3.5 text-ocean" />
            {setup ? "First run" : "Account"}
          </div>
          <h1 className="mt-2.5 text-2xl font-semibold tracking-[-0.03em]">{title}</h1>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
            {setup
              ? "No password exists yet. Pick a name and a password of at least 4 characters."
              : "Enter the dashboard password to continue."}
          </p>
        </header>

        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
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
            <div className="relative">
              <Input
                id="login-password"
                type={show ? "text" : "password"}
                autoComplete={setup ? "new-password" : "current-password"}
                autoFocus={!setup}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-invalid={tooShort ? true : undefined}
                aria-describedby={tooShort ? "login-password-error" : undefined}
                className={`${field} pr-11`}
              />
              <button
                type="button"
                onClick={() => setShow((s) => !s)}
                aria-label={show ? "Hide password" : "Show password"}
                aria-pressed={show}
                className="absolute right-1.5 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-paper hover:text-foreground"
              >
                {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
            {tooShort && (
              <p id="login-password-error" className="text-xs font-medium text-cherry-deep">
                × At least 4 characters.
              </p>
            )}
          </div>

          {message && (
            <Notice tone="strong" title={wait > 0 ? "Locked" : "Not signed in"}>
              {wait > 0 ? (
                <>
                  Too many failed logins. Try again in <span className="font-mono font-semibold tabular-nums text-cherry-deep">{wait} s</span>.
                </>
              ) : (
                message
              )}
            </Notice>
          )}

          <button type="submit" className={buttonClass("solid", "lg", "mt-1 w-full")} disabled={!canSubmit}>
            {login.isPending ? "Checking…" : wait > 0 ? `Wait ${wait} s` : setup ? "Create" : "Sign in"}
            {!login.isPending && wait <= 0 && <ArrowRight className="size-4" />}
          </button>
        </form>
      </div>
      {!setup && (
        <p className="mt-5 text-center text-xs text-muted-foreground">
          Forgot it? Run <code className="rounded bg-card px-1.5 py-0.5 font-mono text-[0.6875rem] text-foreground">python dashboard/app.py set-password</code>
        </p>
      )}
    </Frame>
  );
}
