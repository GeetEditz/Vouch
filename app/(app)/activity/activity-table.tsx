"use client";

import { flexRender, getCoreRowModel, useReactTable, type ColumnDef } from "@tanstack/react-table";
import { formatInTimeZone } from "date-fns-tz";
import { Check, ExternalLink, Users } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";

import {
  EmailStatusBadge,
  OutreachStatusBadge,
  RunStatusBadge,
} from "@/components/app/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { ActivityListRow } from "@/lib/data/activity";
import { withParams } from "@/lib/query";
import { APPROVED_NOTE } from "@/lib/run-status";

import { approveDrafts } from "./actions";
import { openPanel } from "./panel-store";

function PeoplePopover({ row }: { row: ActivityListRow }) {
  if (!row.people.length) return null;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="xs" aria-label={`People at ${row.company_name}`}>
          <Users aria-hidden />
          <span className="num">{row.people.length}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[min(22rem,calc(100vw-2rem))] p-0">
        <ul className="divide-y">
          {row.people.map((person) => (
            <li key={person.id} className="px-4 py-2.5 text-sm">
              <p className="font-medium">{person.full_name}</p>
              <p className="text-muted-foreground">{person.title}</p>
              <p className="mt-1 flex flex-wrap gap-1">
                <EmailStatusBadge status={person.email_status} />
                {person.message ? <OutreachStatusBadge status={person.message} /> : null}
              </p>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

function ApproveButton({ row }: { row: ActivityListRow }) {
  const [pending, startTransition] = useTransition();
  const count = row.draftIds.length;
  if (!count) return null;
  return (
    <Button
      size="xs"
      disabled={pending}
      aria-label={`Approve ${count} ${count === 1 ? "email" : "emails"} for ${row.company_name}`}
      onClick={(event) => {
        event.stopPropagation();
        startTransition(async () => {
          const result = await approveDrafts(row.draftIds);
          if (result.ok) toast.success(APPROVED_NOTE);
          else toast.error(result.error);
        });
      }}
    >
      <Check aria-hidden />
      Approve <span className="num">{count}</span>
    </Button>
  );
}

function ActivityCards({
  rows,
  timezone,
  hrefFor,
}: {
  rows: ActivityListRow[];
  timezone: string;
  hrefFor: (id: string) => string;
}) {
  return (
    <ul className="divide-y overflow-hidden rounded-xl border bg-card lg:hidden">
      {rows.map((row) => (
        <li key={row.id} className="p-3 text-sm">
          <Link href={hrefFor(row.id)} scroll={false} className="block rounded-sm" onClick={() => openPanel(row.id)}>
            <span className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 truncate font-semibold">{row.company_name}</span>
              <time dateTime={row.last_activity} className="num shrink-0 text-xs text-muted-foreground">
                {formatInTimeZone(row.last_activity, timezone, "d MMM, HH:mm")}
              </time>
            </span>
            <span className="block break-words">{row.job_title}</span>
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <RunStatusBadge status={row.status} />
            {row.trigger === "auto" ? <Badge>Auto</Badge> : <Badge variant="outline">You</Badge>}
            <PeoplePopover row={row} />
            <span className="ml-auto">
              <ApproveButton row={row} />
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function ActivityTable({ rows, timezone }: { rows: ActivityListRow[]; timezone: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const hrefFor = (id: string) => `/activity${withParams(params.toString(), { run: id })}`;

  const columns: ColumnDef<ActivityListRow>[] = [
    {
      id: "no",
      header: "No.",
      cell: ({ row }) => <span className="num text-muted-foreground">{row.original.run_no}</span>,
    },
    {
      id: "by",
      header: "Run by",
      cell: ({ row }) =>
        row.original.trigger === "auto" ? <Badge>Auto</Badge> : <Badge variant="outline">You</Badge>,
    },
    {
      id: "company",
      header: "Company",
      cell: ({ row }) => (
        <div className="flex items-center gap-2">
          <span
            aria-hidden
            className="flex size-6 shrink-0 items-center justify-center rounded-md border text-xs font-semibold"
          >
            {row.original.company_name.charAt(0)}
          </span>
          <Link
            href={hrefFor(row.original.id)}
            scroll={false}
            className="rounded-sm font-medium hover:underline"
            onClick={(event) => {
              event.stopPropagation();
              openPanel(row.original.id);
            }}
          >
            {row.original.company_name}
          </Link>
          <span onClick={(event) => event.stopPropagation()}>
            <PeoplePopover row={row.original} />
          </span>
        </div>
      ),
    },
    {
      id: "role",
      header: "Role",
      cell: ({ row }) => (
        <div className="flex items-center gap-1.5">
          <span>{row.original.job_title}</span>
          {row.original.job_url ? (
            <a
              href={row.original.job_url}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-sm"
              onClick={(event) => event.stopPropagation()}
              aria-label={`Open the ${row.original.job_title} posting`}
            >
              <ExternalLink className="size-3.5" aria-hidden />
            </a>
          ) : null}
        </div>
      ),
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) => (
        <div className="flex gap-1">
          <RunStatusBadge status={row.original.status} />
        </div>
      ),
    },
    {
      id: "approve",
      header: "Approval",
      cell: ({ row }) => <ApproveButton row={row.original} />,
    },
    {
      id: "last",
      header: "Last activity",
      cell: ({ row }) => (
        <time dateTime={row.original.last_activity} className="num whitespace-nowrap">
          {formatInTimeZone(row.original.last_activity, timezone, "d MMM, HH:mm")}
        </time>
      ),
    },
  ];

  const table = useReactTable({ data: rows, columns, getCoreRowModel: getCoreRowModel() });

  return (
    <>
      <ActivityCards rows={rows} timezone={timezone} hrefFor={hrefFor} />
      <div className="hidden overflow-hidden rounded-xl border bg-card lg:block">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((group) => (
              <TableRow key={group.id}>
                {group.headers.map((header) => (
                  <TableHead key={header.id}>
                    {flexRender(header.column.columnDef.header, header.getContext())}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.map((row) => (
              <TableRow
                key={row.original.id}
                className="cursor-pointer"
                data-state={params.get("run") === row.original.id ? "selected" : undefined}
                // The company link is the keyboard route; this just widens the target.
                onClick={() => {
                  openPanel(row.original.id);
                  router.push(hrefFor(row.original.id), { scroll: false });
                }}
                // Fetched while the pointer is on its way to the click.
                onPointerEnter={() => router.prefetch(hrefFor(row.original.id))}
              >
                {row.getVisibleCells().map((cell) => (
                  <TableCell key={cell.id}>
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
