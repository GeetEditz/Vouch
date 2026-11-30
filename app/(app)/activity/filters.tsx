"use client";

import { Search, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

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
import { withParams } from "@/lib/query";
import { RUN_STATUS_LABELS } from "@/lib/run-status";

export function ActivityFilterBar() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [q, setQ] = useState(params.get("q") ?? "");
  const debounce = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(debounce.current), []);

  const apply = (changes: Record<string, string | null>) =>
    startTransition(() => {
      router.replace(`${pathname}${withParams(params.toString(), { ...changes, page: null })}`, {
        scroll: false,
      });
    });

  const filtered = ["q", "by", "status", "from", "to"].some((key) => params.has(key));

  return (
    <div
      className="mb-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-3"
      data-pending={pending || undefined}
    >
      <div className="relative col-span-2 min-w-52 sm:flex-1">
        <Search className="pointer-events-none absolute top-2.5 left-3 size-4" aria-hidden />
        <Input
          type="search"
          name="q"
          autoComplete="off"
          aria-label="Search company or role"
          placeholder="Search company or role…"
          className="pl-9"
          value={q}
          onChange={(event) => {
            const value = event.target.value;
            setQ(value);
            clearTimeout(debounce.current);
            debounce.current = setTimeout(() => apply({ q: value }), 300);
          }}
        />
      </div>

      <Select value={params.get("by") ?? "all"} onValueChange={(v) => apply({ by: v === "all" ? null : v })}>
        <SelectTrigger aria-label="Run by" className="w-full sm:w-36">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Run by: all</SelectItem>
          <SelectItem value="manual">Run by: you</SelectItem>
          <SelectItem value="auto">Run by: auto</SelectItem>
        </SelectContent>
      </Select>

      <Select
        value={params.get("status") ?? "all"}
        onValueChange={(v) => apply({ status: v === "all" ? null : v })}
      >
        <SelectTrigger aria-label="Status" className="w-full sm:w-44">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Any status</SelectItem>
          {Object.entries(RUN_STATUS_LABELS).map(([value, label]) => (
            <SelectItem key={value} value={value}>
              {label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {(["from", "to"] as const).map((key) => (
        <div key={key} className="flex min-w-0 flex-col gap-1 sm:flex-row sm:items-center sm:gap-2">
          <Label htmlFor={`activity-${key}`} className="capitalize">
            {key}
          </Label>
          <Input
            id={`activity-${key}`}
            type="date"
            className="num w-full min-w-0 sm:w-38"
            value={params.get(key) ?? ""}
            onChange={(event) => apply({ [key]: event.target.value })}
          />
        </div>
      ))}

      {filtered ? (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            clearTimeout(debounce.current);
            setQ("");
            apply({ q: null, by: null, status: null, from: null, to: null });
          }}
        >
          <X aria-hidden />
          Clear
        </Button>
      ) : null}
    </div>
  );
}
