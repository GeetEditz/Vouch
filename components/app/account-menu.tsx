"use client";

import { Copy, LogOut, Moon, Shield, Sun } from "lucide-react";
import Link from "next/link";
import { useTheme } from "next-themes";
import { useTransition } from "react";
import { toast } from "sonner";

import { signOut } from "@/app/actions/session";
import { resetUser } from "@/lib/analytics/client";
import { SECONDARY_NAV } from "@/components/app/nav-items";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { ShellData } from "@/lib/data/shell";

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

export function AccountMenu({ user }: { user: ShellData["user"] }) {
  const { resolvedTheme, setTheme } = useTheme();
  const [signingOut, startSignOut] = useTransition();

  const copyInvite = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      toast.success("Invite link copied");
    } catch {
      toast.error("Couldn’t copy the link");
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className="rounded-full" aria-label="Account menu">
          <Avatar>
            <AvatarFallback className="bg-secondary text-xs font-medium text-secondary-foreground">
              {initials(user.name)}
            </AvatarFallback>
          </Avatar>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="font-normal">
          <span className="block truncate font-medium">{user.name}</span>
          {user.headline ? (
            <span className="block truncate text-xs text-muted-foreground">{user.headline}</span>
          ) : null}
          <span className="block truncate text-xs text-muted-foreground">{user.email}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {SECONDARY_NAV.map(({ href, label, icon: Icon }) => (
          <DropdownMenuItem key={href} asChild>
            <Link href={href}>
              <Icon aria-hidden />
              {label}
            </Link>
          </DropdownMenuItem>
        ))}
        {user.isAdmin ? (
          <DropdownMenuItem asChild>
            <Link href="/admin">
              <Shield aria-hidden />
              Admin
            </Link>
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuItem onSelect={copyInvite}>
          <Copy aria-hidden />
          Refer a friend
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}>
          <Sun className="hidden dark:block" aria-hidden />
          <Moon className="dark:hidden" aria-hidden />
          <span className="dark:hidden">Dark theme</span>
          <span className="hidden dark:inline">Light theme</span>
        </DropdownMenuItem>
        <DropdownMenuItem disabled={signingOut} onSelect={() => {
            resetUser();
            startSignOut(() => signOut());
          }}>
          <LogOut aria-hidden />
          Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
