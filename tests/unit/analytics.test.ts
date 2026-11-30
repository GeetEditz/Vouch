/** Analytics must never carry anything private, and must stay off without a key. */
import { beforeEach, describe, expect, it, vi } from "vitest";

import { analyticsEnabled, uiHost } from "@/lib/analytics/config";
import { experienceBucket } from "@/lib/analytics/events";
import { isForbiddenKey, redactText, REDACTED, sanitize } from "@/lib/analytics/sanitize";
import { workerTracker } from "@/supabase/functions/_shared/analytics";

describe("sanitize", () => {
  it.each([
    "email", "to_email", "from_email", "contactEmail", "full_name", "contact_name", "name", "subject", "body", "resume_text",
    "snippet", "currentCtc", "expected_salary", "phone", "refresh_token", "api_key", "password", "linkedin_url",
  ])("drops the property %s", (key) => {
    expect(sanitize({ [key]: "x", kept: 1 })).toEqual({ kept: 1 });
  });

  it("keeps the properties events actually use", () => {
    const used = { method: "api", result: "verified", step_name: "Resume", drafts_created: 4, verified_emails: 4, people_found: 11, filters_used: ["remote"], sentiment: "positive", source_detected: "lever.co" };
    expect(sanitize(used)).toEqual(used);
    expect(isForbiddenKey("email_lookup")).toBe(false);
  });

  it("blanks addresses and phone numbers wherever they appear", () => {
    expect(redactText("write to priya.iyer@northwind.example now")).toBe(`write to ${REDACTED} now`);
    expect(redactText("call +91 98765 43210 or 987-654-3210")).not.toMatch(/\d{4}/);
    expect(sanitize({ $exception_message: "no mailbox a@b.co", list: ["x@y.org"], deep: { note: "ph 9876543210" } })).toEqual({
      $exception_message: `no mailbox ${REDACTED}`,
      list: [REDACTED],
      deep: { note: `ph ${REDACTED}` },
    });
  });

  it("cuts query strings, which can carry tokens, from addresses", () => {
    expect(sanitize({ $current_url: "https://app.example/jobs?q=a@b.co#x", job_link: "https://x.example/j?token=abc" })).toEqual({
      $current_url: "https://app.example/jobs",
      job_link: "https://x.example/j",
    });
  });

  it("leaves ids and PostHog's own identifiers alone", () => {
    const id = "eb8573f5-9f52-45f0-8d14-8b3c42e18765";
    expect(redactText(`run ${id}`)).toBe(`run ${id}`);
    expect(sanitize({ distinct_id: id, token: "phc_x", $session_id: "0192-1234567-89" })).toEqual({ distinct_id: id, token: "phc_x", $session_id: "0192-1234567-89" });
  });
});

describe("switching analytics on", () => {
  it("needs a key and is never on in unit tests", () => {
    expect(analyticsEnabled("", "production")).toBe(false);
    expect(analyticsEnabled("phc_x", "test")).toBe(false);
    expect(analyticsEnabled("phc_x", "production")).toBe(true);
    expect(uiHost("https://eu.i.posthog.com")).toBe("https://eu.posthog.com");
  });

  it("puts experience into ranges", () => {
    expect([null, 0.4, 2, 4, 9].map(experienceBucket)).toEqual(["unknown", "0-1", "1-3", "3-5", "5+"]);
  });
});

describe("identifying people in the browser", () => {
  const posthog = { init: vi.fn(), identify: vi.fn(), register: vi.fn(), reset: vi.fn(), capture: vi.fn() };
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    vi.stubGlobal("window", { localStorage: { getItem: () => null, setItem: () => {} }, location: { pathname: "/" } });
    vi.doMock("posthog-js", () => ({ default: posthog }));
  });

  const load = async (enabled: boolean) => {
    vi.doMock("@/lib/analytics/config", () => ({ analyticsEnabled: () => enabled, analyticsConfig: { key: "phc_x", host: "https://us.i.posthog.com", environment: "local", appVersion: "t" }, uiHost }));
    vi.doMock("./config", () => ({}));
    return import("@/lib/analytics/client");
  };

  it("does nothing at all without a key", async () => {
    const client = await load(false);
    client.initAnalytics();
    client.identifyUser("u1", { plan: "trial" });
    client.track("logged_in", { method: "google" });
    client.resetUser();
    expect(Object.values(posthog).every((fn) => fn.mock.calls.length === 0)).toBe(true);
  });

  it("identifies by account id with safe properties, and resets on sign out", async () => {
    const client = await load(true);
    client.initAnalytics();
    client.identifyUser("u1", { plan: "trial", city: "a@b.co" });
    client.resetUser();
    expect(posthog.identify).toHaveBeenCalledWith("u1", { plan: "trial", city: REDACTED });
    expect(posthog.reset).toHaveBeenCalledOnce();
    const config = posthog.init.mock.calls[0]![1];
    expect(config).toMatchObject({ persistence: "memory", disable_session_recording: true, mask_all_text: true, mask_all_element_attributes: true, respect_dnt: true });
    expect(config.session_recording).toMatchObject({ maskAllInputs: true, maskTextSelector: "*", recordBody: false, recordHeaders: false });
  });
});

describe("worker events", () => {
  it("stays quiet without a key", () => {
    const doFetch = vi.fn();
    workerTracker(() => undefined, doFetch as unknown as typeof fetch)("u", "stop_received", {});
    expect(doFetch).not.toHaveBeenCalled();
  });

  it("posts sanitised events and never throws", async () => {
    const doFetch = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () => new Response("{}"));
    const track = workerTracker((name) => (name === "POSTHOG_KEY" ? "phc_x" : undefined), doFetch as unknown as typeof fetch);
    track("u", "email_send_failed", { error_code: "x a@b.co" });
    const body = JSON.parse(String(doFetch.mock.calls[0]![1].body));
    expect(body).toMatchObject({ event: "email_send_failed", distinct_id: "u", properties: { error_code: `x ${REDACTED}`, environment: "production" } });
    expect(() => workerTracker(() => "k", (() => { throw new Error("down"); }) as typeof fetch)("u", "stop_received", {})).not.toThrow();
  });
});
