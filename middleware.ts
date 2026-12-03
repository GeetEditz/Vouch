import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { publicEnv } from "@/lib/env";
import { decideRoute } from "@/lib/routing";
import type { Database } from "@/lib/supabase/database.types";

const ACTIVITY_THROTTLE_MS = 10 * 60 * 1000;

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(publicEnv.supabaseUrl, publicEnv.supabaseKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet, headers) => {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
        for (const [key, value] of Object.entries(headers ?? {})) {
          response.headers.set(key, value);
        }
      },
    },
  });

  // getClaims verifies the token; getSession alone would trust the cookie.
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims.sub;

  let onboarded = false;
  if (userId) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("onboarded, last_active_at")
      .eq("id", userId)
      .maybeSingle();
    onboarded = profile?.onboarded ?? false;

    // Autopilot cares about activity, but not to the second.
    if (profile && Date.now() - Date.parse(profile.last_active_at) > ACTIVITY_THROTTLE_MS) {
      await supabase
        .from("profiles")
        .update({ last_active_at: new Date().toISOString() })
        .eq("id", userId);
    }
  }

  const { redirect } = decideRoute({
    pathname: request.nextUrl.pathname,
    search: request.nextUrl.search,
    signedIn: Boolean(userId),
    onboarded,
  });
  if (!redirect) return response;

  const redirectResponse = NextResponse.redirect(new URL(redirect, request.url));
  // Keep any refreshed session cookies on the redirect.
  for (const cookie of response.cookies.getAll()) redirectResponse.cookies.set(cookie);
  return redirectResponse;
}

// The landing page stays static; this only adds a sign-in check in front of it.
export const config = {
  matcher: [
    "/",
    "/login",
    "/onboarding",
    "/dashboard/:path*",
    "/configure/:path*",
    "/activity/:path*",
    "/jobs/:path*",
    "/profile/:path*",
    "/help/:path*",
    "/upgrade/:path*",
    "/notifications/:path*",
    "/admin/:path*",
  ],
};
