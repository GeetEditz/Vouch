"use client";

import { Check, X } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import type { TourStep } from "@/lib/tours";

const EVENT = "vouch:tour";
const key = (id: string) => `vouch-tour:${id}`;
const PAD = 8;

type Box = { top: number; left: number; width: number; height: number };

/** Starts a tour again, from the first card. */
export function startTour(id: string) {
  try {
    localStorage.removeItem(key(id));
  } catch {
    // Storage can be blocked; the tour still opens.
  }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: id }));
}

export function TourButton({ id, label = "Take the tour" }: { id: string; label?: string }) {
  return (
    <Button type="button" variant="outline" size="sm" onClick={() => startTour(id)}>
      {label}
    </Button>
  );
}

/**
 * A step-by-step guide that points at parts of the page and says what to do and what not to.
 * Opens by itself once per person (remembered in this browser), or on demand.
 */
export function Tour({ id, steps }: { id: string; steps: TourStep[] }) {
  const [index, setIndex] = useState<number | null>(null);
  const [box, setBox] = useState<Box | null>(null);
  const next = useRef<HTMLButtonElement>(null);
  const step = index === null ? null : steps[index];

  const finish = useCallback(() => {
    try {
      localStorage.setItem(key(id), "done");
    } catch {
      // Not remembered; it may open again next time.
    }
    setIndex(null);
  }, [id]);

  // Opens once on first visit, when asked for with ?tour=<id>, or when a button asks.
  useEffect(() => {
    let seen = false;
    try {
      seen = localStorage.getItem(key(id)) !== null;
    } catch {
      seen = false;
    }
    const asked = new URLSearchParams(window.location.search).get("tour") === id;
    // A moment for the page to settle, so the targets exist and have their final size.
    const timer = window.setTimeout(() => (!seen || asked) && setIndex(0), 600);
    const onAsk = (event: Event) => (event as CustomEvent<string>).detail === id && setIndex(0);
    window.addEventListener(EVENT, onAsk);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener(EVENT, onAsk);
    };
  }, [id]);

  const measure = useCallback(() => {
    const el = step?.target ? document.querySelector(step.target) : null;
    if (!el) return setBox(null);
    const rect = el.getBoundingClientRect();
    setBox({ top: rect.top, left: rect.left, width: rect.width, height: rect.height });
  }, [step]);

  useLayoutEffect(() => {
    if (!step) return;
    const el = step.target ? document.querySelector(step.target) : null;
    el?.scrollIntoView({ block: "center", behavior: "instant" as ScrollBehavior });
    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [step, measure]);

  useEffect(() => {
    if (step) next.current?.focus();
  }, [step]);

  useEffect(() => {
    if (index === null) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") finish();
      if (event.key === "ArrowRight" || event.key === "Enter") setIndex((i) => (i === null ? i : Math.min(i + 1, steps.length - 1)));
      if (event.key === "ArrowLeft") setIndex((i) => (i === null ? i : Math.max(i - 1, 0)));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, finish, steps.length]);

  if (index === null || !step) return null;
  const last = index === steps.length - 1;

  // Below the highlighted part when there is room, otherwise above it. Phones use the bottom edge.
  const narrow = typeof window !== "undefined" && window.innerWidth < 640;
  const cardWidth = Math.min(380, (typeof window === "undefined" ? 380 : window.innerWidth) - 24);
  let style: React.CSSProperties;
  if (!box || narrow) {
    style = narrow
      ? { left: 12, right: 12, bottom: 12 }
      : { left: "50%", top: "50%", width: cardWidth, transform: "translate(-50%, -50%)" };
  } else {
    const below = box.top + box.height + PAD + 12;
    const roomBelow = window.innerHeight - below > 230;
    const left = Math.min(Math.max(12, box.left), window.innerWidth - cardWidth - 12);
    style = roomBelow
      ? { top: below, left, width: cardWidth }
      : { bottom: Math.max(12, window.innerHeight - box.top + PAD + 12), left, width: cardWidth };
  }

  return (
    <div className="fixed inset-0 z-[100]">
      {/* Blocks clicks on the page while the tour is open. */}
      <div className="absolute inset-0" onClick={(event) => event.stopPropagation()} />
      {box ? (
        <div
          aria-hidden
          className="pointer-events-none absolute rounded-xl shadow-[0_0_0_9999px_rgba(0,0,0,0.65)] ring-2 ring-white transition-all duration-300"
          style={{ top: box.top - PAD, left: box.left - PAD, width: box.width + PAD * 2, height: box.height + PAD * 2 }}
        />
      ) : (
        <div aria-hidden className="absolute inset-0 bg-black/65" />
      )}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        className="absolute rounded-xl border bg-card p-5 text-card-foreground shadow-2xl"
        style={style}
      >
        <div className="flex items-start justify-between gap-3">
          <p className="num text-xs text-muted-foreground">
            {index + 1} of {steps.length}
          </p>
          <button type="button" onClick={finish} className="-mt-1 -mr-1 rounded p-1 text-muted-foreground hover:text-foreground" aria-label="Close the tour">
            <X className="size-4" aria-hidden />
          </button>
        </div>
        <h2 id="tour-title" className="mt-1 text-lg font-semibold tracking-tight">
          {step.title}
        </h2>
        <ul className="mt-3 space-y-2 text-sm">
          <li className="flex gap-2">
            <Check className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>
              <span className="sr-only">Do: </span>
              {step.do}
            </span>
          </li>
          {step.dont ? (
            <li className="flex gap-2 text-muted-foreground">
              <X className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>
                <span className="sr-only">Don’t: </span>
                {step.dont}
              </span>
            </li>
          ) : null}
        </ul>
        <div className="mt-5 flex items-center justify-between gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={finish}>
            Skip tour
          </Button>
          <div className="flex gap-2">
            {index > 0 ? (
              <Button type="button" variant="outline" size="sm" onClick={() => setIndex(index - 1)}>
                Back
              </Button>
            ) : null}
            <Button ref={next} type="button" size="sm" onClick={() => (last ? finish() : setIndex(index + 1))}>
              {last ? "Got it" : "Next"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
