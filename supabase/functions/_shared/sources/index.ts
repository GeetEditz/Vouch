import { ashbySource, greenhouseSource, kekaSource, leverSource, recruiteeSource } from "./ats.ts";
import { freshteamSource, instahyreSource, zohoSource } from "./html-boards.ts";
import type { Provider, Source } from "./types.ts";

export const SOURCES: Partial<Record<Provider, Source>> = Object.fromEntries(
  [greenhouseSource, leverSource, ashbySource, recruiteeSource, kekaSource, zohoSource, freshteamSource, instahyreSource].map(
    (source) => [source.provider, source],
  ),
);
