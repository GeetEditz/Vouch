import { describe, expect, it } from "vitest";

import { panelView } from "@/app/(app)/activity/panel-store";

describe("the run panel", () => {
  it("opens at once, then shows what arrived", () => {
    expect(panelView({ opening: "a", closed: null }, null)).toEqual({ open: true, loading: true });
    expect(panelView({ opening: "a", closed: null }, "a")).toEqual({ open: true, loading: false });
    expect(panelView({ opening: "b", closed: null }, "a")).toEqual({ open: true, loading: true });
  });

  it("closes at once, before the page catches up", () => {
    expect(panelView({ opening: null, closed: "a" }, "a")).toEqual({ open: false, loading: false });
    expect(panelView({ opening: null, closed: null }, "a")).toEqual({ open: true, loading: false });
    expect(panelView({ opening: null, closed: "a" }, null)).toEqual({ open: false, loading: false });
  });
});
