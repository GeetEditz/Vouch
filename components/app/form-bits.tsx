"use client";

import { X } from "lucide-react";
import { useCallback, useEffect, useState, useTransition } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import type { ActionResult } from "@/lib/result";
import { cn } from "@/lib/utils";

/** Form state with an unsaved-changes flag and a guard against closing the tab. */
export function useDraft<T>(
  initial: T,
  save: (value: T) => Promise<ActionResult>,
  /** Suggested values to start from, shown as unsaved changes. */
  proposed?: T,
) {
  const [saved, setSaved] = useState(initial);
  const [value, setValue] = useState(proposed ?? initial);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const dirty = JSON.stringify(saved) !== JSON.stringify(value);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const submit = useCallback(
    () =>
      startTransition(async () => {
        setError(null);
        const result = await save(value);
        if (result.ok) {
          setSaved(value);
          toast.success("Saved");
        } else {
          setError(result.error);
          toast.error(result.error);
        }
      }),
    [save, value],
  );

  const set = useCallback((changes: Partial<T>) => setValue((v) => ({ ...v, ...changes })), []);

  const reset = () => {
    setError(null);
    setValue(saved);
  };

  return { value, set, setValue, dirty, pending, error, submit, reset };
}

export function SaveForm({
  draft,
  children,
}: {
  draft: Pick<ReturnType<typeof useDraft>, "dirty" | "pending" | "error" | "submit" | "reset">;
  children: React.ReactNode;
}) {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        draft.submit();
      }}
      className="space-y-6"
    >
      {children}
      {draft.error ? (
        <p role="alert" className="text-sm text-destructive-text">
          {draft.error}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-3 border-t pt-4">
        <Button type="submit" disabled={!draft.dirty || draft.pending}>
          {draft.pending ? "Saving…" : "Save"}
        </Button>
        {draft.dirty ? (
          <>
            <Button type="button" variant="ghost" onClick={draft.reset}>
              Discard
            </Button>
            <p role="status" className="flex items-center gap-2 text-sm">
              <span aria-hidden className="size-2 rounded-full bg-primary" />
              Unsaved changes
            </p>
          </>
        ) : null}
      </div>
    </form>
  );
}

export function SwitchRow({
  id,
  label,
  help,
  checked,
  onChange,
  disabled,
}: {
  id: string;
  label: string;
  help?: string;
  checked: boolean;
  onChange: (on: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <Label htmlFor={id}>{label}</Label>
        {help ? <p className="mt-1 text-sm text-muted-foreground">{help}</p> : null}
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onChange} disabled={disabled} />
    </div>
  );
}

export function SelectField({
  id,
  label,
  help,
  value,
  options,
  onChange,
}: {
  id: string;
  label: string;
  help?: string;
  value: string;
  options: { value: string; label: string; disabled?: boolean }[];
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id} className="w-full sm:w-56">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value} disabled={o.disabled}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {help ? <p className="text-sm text-muted-foreground">{help}</p> : null}
    </div>
  );
}

export function TextField({
  id,
  label,
  help,
  className,
  ...props
}: React.ComponentProps<typeof Input> & { id: string; label: string; help?: string }) {
  return (
    <div className={cn("space-y-2", className)}>
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} name={id} autoComplete="off" {...props} />
      {help ? <p className="text-sm text-muted-foreground">{help}</p> : null}
    </div>
  );
}

export function TagInput({
  id,
  label,
  help,
  values,
  onChange,
  max = 60,
}: {
  id: string;
  label: string;
  help?: string;
  values: string[];
  onChange: (values: string[]) => void;
  max?: number;
}) {
  const [text, setText] = useState("");

  const add = () => {
    const tag = text.trim().replace(/,$/, "").trim();
    if (!tag) return;
    if (!values.some((v) => v.toLowerCase() === tag.toLowerCase()) && values.length < max) {
      onChange([...values, tag]);
    }
    setText("");
  };

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      {values.length ? (
        <ul className="flex flex-wrap gap-1.5">
          {values.map((value) => (
            <li key={value}>
              <Badge variant="outline" className="gap-1 py-1">
                {value}
                <button
                  type="button"
                  className="rounded-sm"
                  aria-label={`Remove ${value}`}
                  onClick={() => onChange(values.filter((v) => v !== value))}
                >
                  <X className="size-3" aria-hidden />
                </button>
              </Badge>
            </li>
          ))}
        </ul>
      ) : null}
      <Input
        id={id}
        name={id}
        value={text}
        autoComplete="off"
        placeholder="Type and press Enter…"
        onChange={(event) => setText(event.target.value)}
        onBlur={add}
        onKeyDown={(event) => {
          if (event.key !== "Enter" && event.key !== ",") return;
          event.preventDefault();
          add();
        }}
      />
      {help ? <p className="text-sm text-muted-foreground">{help}</p> : null}
    </div>
  );
}
