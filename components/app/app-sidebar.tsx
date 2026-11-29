"use client";

import { ChevronsUpDown, Copy, LogOut, Moon, Sun } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { useTransition } from "react";
import { toast } from "sonner";

import { signOut } from "@/app/actions/session";
import { NAV_ITEMS } from "@/components/app/nav-items";
import { Wordmark } from "@/components/app/wordmark";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import type { ShellData } from "@/lib/data/shell";

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

export function AppSidebar({
  user,
  plan,
}: {
  user: ShellData["user"];
  plan: ShellData["plan"];
}) {
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();
  const { resolvedTheme, setTheme } = useTheme();
  const [signingOut, startSignOut] = useTransition();

  const copyInvite = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      toast.success("Link copied");
    } catch {
      toast.error("Couldn't copy the link");
    }
  };

  return (
    <Sidebar>
      <SidebarHeader className="h-14 flex-row items-center justify-between border-b px-4">
        <Wordmark href="/dashboard" />
        {plan.expired ? (
          <Badge asChild variant="destructive">
            <Link href="/upgrade">Expired · Renew</Link>
          </Badge>
        ) : (
          <Badge asChild variant="outline">
            <Link href="/upgrade">{plan.name}</Link>
          </Badge>
        )}
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <nav aria-label="Main">
            <SidebarMenu>
              {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
                const active = pathname === href || pathname.startsWith(`${href}/`);
                return (
                  <SidebarMenuItem key={href}>
                    <SidebarMenuButton asChild isActive={active}>
                      <Link
                        href={href}
                        aria-current={active ? "page" : undefined}
                        onClick={() => setOpenMobile(false)}
                      >
                        <Icon aria-hidden />
                        <span>{label}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </nav>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="gap-2 border-t p-2">
        <div className="rounded-xl border bg-card p-3">
          <p className="text-sm font-medium">Refer a friend</p>
          <p className="mt-0.5 mb-2 text-xs text-muted-foreground">Share Vouch with someone job hunting.</p>
          <Button variant="outline" size="sm" className="w-full" onClick={copyInvite}>
            <Copy aria-hidden />
            Copy link
          </Button>
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex w-full items-center gap-2 rounded-lg p-2 text-left hover:bg-sidebar-accent"
            >
              <Avatar>
                <AvatarFallback>{initials(user.name)}</AvatarFallback>
              </Avatar>
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block truncate text-sm font-medium">{user.name}</span>
                {user.headline ? (
                  <span className="block truncate text-xs text-muted-foreground">{user.headline}</span>
                ) : null}
                <span className="block truncate text-xs text-muted-foreground">{user.email}</span>
              </span>
              <ChevronsUpDown className="size-4 shrink-0" aria-hidden />
              <span className="sr-only">Account menu</span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="start" className="w-(--radix-dropdown-menu-trigger-width)">
            <DropdownMenuItem onSelect={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}>
              <Sun className="hidden dark:block" aria-hidden />
              <Moon className="dark:hidden" aria-hidden />
              <span className="dark:hidden">Dark theme</span>
              <span className="hidden dark:inline">Light theme</span>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem disabled={signingOut} onSelect={() => startSignOut(() => signOut())}>
              <LogOut aria-hidden />
              Log out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
