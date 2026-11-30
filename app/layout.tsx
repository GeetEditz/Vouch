import type { Metadata, Viewport } from "next";

import { ConsentNotice } from "@/components/analytics/consent";
import { Providers } from "@/components/app/providers";
import { publicEnv } from "@/lib/env";

import { mono, sans } from "./fonts";

import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(publicEnv.appUrl),
  title: { default: "Vouch — Get referred, not ignored.", template: "%s · Vouch" },
  description:
    "Vouch finds jobs that match your resume, finds people who work there, and asks them for a referral from your own Gmail.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fcfcfc" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${sans.variable} ${mono.variable}`}
      suppressHydrationWarning
    >
      <body>
        <Providers>
          {children}
          <ConsentNotice />
        </Providers>
      </body>
    </html>
  );
}
