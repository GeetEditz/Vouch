import localFont from "next/font/local";
import { GeistSans } from "geist/font/sans";

export const sans = GeistSans;

// Same file the `geist` package uses, without the preload: mono only appears in
// small numbers, so it should not compete with the headline font on first load.
export const mono = localFont({
  src: "../node_modules/geist/dist/fonts/geist-mono/GeistMono-Variable.woff2",
  variable: "--font-geist-mono",
  weight: "100 900",
  adjustFontFallback: false,
  preload: false,
  fallback: ["monospace"],
});
