import bundleAnalyzer from "@next/bundle-analyzer";
import type { NextConfig } from "next";

import pkg from "./package.json";

// PostHog is reached through our own address, so blockers don't drop events.
const posthogHost = process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com";
const posthogAssets = posthogHost.replace(".i.posthog.com", "-assets.i.posthog.com");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  env: {
    NEXT_PUBLIC_APP_ENV: process.env.VERCEL_ENV ?? "local",
    NEXT_PUBLIC_APP_VERSION: `${pkg.version}+${(process.env.VERCEL_GIT_COMMIT_SHA ?? "local").slice(0, 7)}`,
  },
  skipTrailingSlashRedirect: true,
  async rewrites() {
    return [
      { source: "/ingest/static/:path*", destination: `${posthogAssets}/static/:path*` },
      { source: "/ingest/array/:path*", destination: `${posthogAssets}/array/:path*` },
      { source: "/ingest/:path*", destination: `${posthogHost}/:path*` },
    ];
  },
  // The dev badge sits on top of the floating dock.
  devIndicators: false,
  outputFileTracingRoot: import.meta.dirname,
  experimental: {
    // Resume uploads go through a Server Action; the bucket itself caps at 5 MB.
    serverActions: { bodySizeLimit: "6mb" },
    optimizePackageImports: ["lucide-react", "date-fns", "radix-ui"],
  },
};

// `ANALYZE=true pnpm build` writes .next/analyze/*.json
export default bundleAnalyzer({
  enabled: process.env.ANALYZE === "true",
  openAnalyzer: false,
  analyzerMode: "json",
})(nextConfig);
