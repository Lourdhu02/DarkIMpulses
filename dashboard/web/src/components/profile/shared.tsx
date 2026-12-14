"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export const inputClass = "h-9 rounded-none border-foreground shadow-none";
export const textareaClass = "min-h-24 rounded-none border-foreground shadow-none";
export const primary = "h-9 rounded-none px-4";
export const secondary = "h-9 rounded-none border-foreground px-4";
export const dialogClass = "rounded-none border border-foreground p-6 shadow-none ring-0";
export const footerClass = "mx-0 mb-0 gap-2 rounded-none border-t-0 bg-transparent p-0 pt-2";
export const selectTrigger = "h-9 w-full rounded-none border-foreground px-3 shadow-none";
export const selectContent = "rounded-none border border-foreground shadow-none ring-0";
export const thClass = "label-caps h-9 border-b border-foreground px-2 text-left align-bottom font-semibold first:pl-0";
export const tdClass = "border-b border-border px-2 py-2.5 align-middle first:pl-0";

export const failToast = (err: unknown) => (err instanceof Error ? err.message : "Request failed");

export function Field({
  id,
  label,
  optional,
  hint,
  className,
  children,
}: {
  id: string;
  label: string;
  optional?: boolean;
  hint?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <Label htmlFor={id} className="label-caps">
        {label}
        {optional && <span className="font-normal normal-case tracking-normal">(optional)</span>}
      </Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function TextField({
  id,
  label,
  value,
  onChange,
  type = "text",
  optional,
  hint,
  className,
  maxLength = 200,
  autoComplete,
  placeholder,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  optional?: boolean;
  hint?: string;
  className?: string;
  maxLength?: number;
  autoComplete?: string;
  placeholder?: string;
}) {
  return (
    <Field id={id} label={label} optional={optional} hint={hint} className={className}>
      <Input
        id={id}
        type={type}
        value={value}
        maxLength={maxLength}
        autoComplete={autoComplete}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={inputClass}
      />
    </Field>
  );
}

export function AreaField({
  id,
  label,
  value,
  onChange,
  optional,
  hint,
  className,
  maxLength = 2000,
  placeholder,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  optional?: boolean;
  hint?: string;
  className?: string;
  maxLength?: number;
  placeholder?: string;
}) {
  return (
    <Field id={id} label={label} optional={optional} hint={hint} className={className}>
      <Textarea
        id={id}
        value={value}
        maxLength={maxLength}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className={textareaClass}
      />
    </Field>
  );
}

export function SaveRow({
  pending,
  dirty,
  label = "Save",
  onReset,
}: {
  pending: boolean;
  dirty: boolean;
  label?: string;
  onReset?: () => void;
}) {
  return (
    <div className="flex items-center gap-3 border-t border-border pt-5">
      <button
        type="submit"
        disabled={pending || !dirty}
        className="inline-flex h-9 items-center bg-foreground px-4 text-sm font-medium text-background disabled:opacity-50"
      >
        {pending ? "Saving…" : label}
      </button>
      {onReset && (
        <button
          type="button"
          disabled={pending || !dirty}
          onClick={onReset}
          className="inline-flex h-9 items-center border border-foreground px-4 text-sm font-medium disabled:opacity-50"
        >
          Reset
        </button>
      )}
      <span className="text-xs text-muted-foreground" aria-live="polite">
        {dirty ? "Unsaved changes" : ""}
      </span>
    </div>
  );
}
