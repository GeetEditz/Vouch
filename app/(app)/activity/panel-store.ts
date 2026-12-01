/*
 * Which run's panel the user just asked to open or close. The panel's contents
 * come from the server, so without this it would wait for the round trip both ways.
 */
import { useSyncExternalStore } from "react";

export type Panel = {
  /** Clicked and not yet loaded. */
  opening: string | null;
  /** Closed here while the page still holds its contents. */
  closed: string | null;
};

const IDLE: Panel = { opening: null, closed: null };
let panel = IDLE;
const listeners = new Set<() => void>();

function set(next: Panel): void {
  panel = next;
  listeners.forEach((listener) => listener());
}

export const openPanel = (runId: string) => set({ opening: runId, closed: null });
export const closePanel = (runId: string | null) => set({ opening: null, closed: runId });
export const settlePanel = () => set(IDLE);

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export const usePanel = () => useSyncExternalStore(subscribe, () => panel, () => IDLE);

/** What the panel should show, given what the user asked for and what has arrived. */
export function panelView(asked: Panel, loadedId: string | null): { open: boolean; loading: boolean } {
  if (asked.opening) return { open: true, loading: asked.opening !== loadedId };
  return { open: loadedId !== null && loadedId !== asked.closed, loading: false };
}
