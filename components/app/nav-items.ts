import {
  Activity,
  Briefcase,
  CircleHelp,
  LayoutList,
  SlidersHorizontal,
  Sparkles,
  User,
} from "lucide-react";

/** Shown in the floating dock. */
export const PRIMARY_NAV = [
  { href: "/dashboard", label: "Today", icon: LayoutList },
  { href: "/activity", label: "Activity", icon: Activity },
  { href: "/jobs", label: "Jobs", icon: Briefcase },
  { href: "/configure", label: "Configure", icon: SlidersHorizontal },
  { href: "/profile", label: "Profile", icon: User },
] as const;

/** Reached from the account menu. */
export const SECONDARY_NAV = [
  { href: "/upgrade", label: "Upgrade", icon: Sparkles },
  { href: "/help", label: "Help", icon: CircleHelp },
] as const;
