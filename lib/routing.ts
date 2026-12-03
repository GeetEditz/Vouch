const APP_PREFIXES = [
  "/dashboard",
  "/configure",
  "/activity",
  "/jobs",
  "/profile",
  "/help",
  "/upgrade",
  "/notifications",
  "/admin",
];

function isAppPath(pathname: string): boolean {
  return APP_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/** Only same-origin paths survive, so `?next=` can't be used as an open redirect. */
export function safeNext(value: string | null | undefined, fallback = "/dashboard"): string {
  if (!value || !value.startsWith("/")) return fallback;
  const base = "http://vouch.invalid";
  const url = new URL(value, base);
  if (url.origin !== base) return fallback;
  return `${url.pathname}${url.search}`;
}

export type RouteDecision = { redirect: string } | { redirect: null };

export function decideRoute(input: {
  pathname: string;
  search: string;
  signedIn: boolean;
  onboarded: boolean;
}): RouteDecision {
  const { pathname, search, signedIn, onboarded } = input;
  const needsAuth = isAppPath(pathname) || pathname === "/onboarding";

  if (!signedIn) {
    return needsAuth
      ? { redirect: `/login?next=${encodeURIComponent(pathname + search)}` }
      : { redirect: null };
  }
  // Someone still signed in who opens the site goes straight back to their work.
  if (pathname === "/login" || pathname === "/") return { redirect: onboarded ? "/dashboard" : "/onboarding" };
  if (!onboarded && isAppPath(pathname)) return { redirect: "/onboarding" };
  if (onboarded && pathname === "/onboarding") return { redirect: "/dashboard" };
  return { redirect: null };
}
