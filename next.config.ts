import bundleAnalyzer from "@next/bundle-analyzer";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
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
