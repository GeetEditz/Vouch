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
import { Switch } from "@/components/ui/switch";
import { withParams } from "@/lib/query";

type Option = { value: string; label: string };

const ANY = "any";

export function JobFilterBar({ locations }: { locations: string[] }) {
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

  const select = (key: string, label: string, options: Option[], fallback = ANY) => (
    <Select
      value={params.get(key) ?? fallback}
      onValueChange={(v) => apply({ [key]: v === fallback ? null : v })}
    >
      <SelectTrigger aria-label={label} className="w-full sm:w-auto sm:min-w-36">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  const toggle = (key: string, label: string) => (
    <div className="flex items-center gap-2">
      <Switch
        id={`jobs-${key}`}
        checked={params.get(key) === "1"}
        onCheckedChange={(on) => apply({ [key]: on ? "1" : null })}
      />
      <Label htmlFor={`jobs-${key}`}>{label}</Label>
    </div>
  );

  return (
    <div className="mb-4 space-y-3" data-pending={pending || undefined}>
      <div className="relative">
        <Search className="pointer-events-none absolute top-2.5 left-3 size-4" aria-hidden />
        <Input
          type="search"
          name="q"
          autoComplete="off"
          aria-label="Search role or company"
          placeholder="Search role or company…"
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

      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        {select("location", "Location", [
          { value: ANY, label: "Any location" },
          ...locations.map((l) => ({ value: l, label: l })),
        ])}
        {select("exp", "Experience", [
          { value: ANY, label: "Any experience" },
          ...[0, 1, 2, 3, 5, 8].map((n) => ({ value: String(n), label: `${n} years` })),
        ])}
        {select("size", "Company size", [
          { value: ANY, label: "Any size" },
          { value: "small", label: "Under 200" },
          { value: "mid", label: "200 to 999" },
          { value: "large", label: "1,000+" },
        ])}
        {select("within", "Posted within", [
          { value: ANY, label: "Any time" },
          { value: "1", label: "Last 24 hours" },
          { value: "3", label: "Last 3 days" },
          { value: "7", label: "Last 7 days" },
          { value: "30", label: "Last 30 days" },
        ])}
        {select("min", "Minimum match", [
          { value: ANY, label: "Any match" },
          ...[60, 70, 80, 90].map((n) => ({ value: String(n), label: `${n}% and up` })),
        ])}
        {select(
          "sort",
          "Sort by",
          [
            { value: "newest", label: "Newest" },
            { value: "match", label: "Best match" },
          ],
          "newest",
        )}
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        {toggle("remote", "Remote only")}
        {toggle("hide_run", "Hide already run")}
        {[...params.keys()].some((k) => k !== "page" && k !== "sort") ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              clearTimeout(debounce.current);
              setQ("");
              startTransition(() => router.replace(pathname, { scroll: false }));
            }}
          >
            <X aria-hidden />
            Clear filters
          </Button>
        ) : null}
      </div>
    </div>
  );
}
