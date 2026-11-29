import {
  Activity,
  Briefcase,
  CircleHelp,
  LayoutDashboard,
  SlidersHorizontal,
  Sparkles,
  User,
} from "lucide-react";

export const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/configure", label: "Configure", icon: SlidersHorizontal },
  { href: "/activity", label: "My Activity", icon: Activity },
  { href: "/jobs", label: "Jobs", icon: Briefcase },
  { href: "/profile", label: "Profile", icon: User },
  { href: "/help", label: "Help", icon: CircleHelp },
  { href: "/upgrade", label: "Upgrade", icon: Sparkles },
] as const;
