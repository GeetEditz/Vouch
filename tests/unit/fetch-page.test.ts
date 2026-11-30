import { describe, expect, it } from "vitest";

import { fetchPage, type FetchDeps } from "@/lib/jobs/fetch-page";
import { isAllowed } from "@/lib/jobs/robots";

type Route = () => Response;
const html = (body = "<h1>Job</h1>", init: ResponseInit = {}): Route => () =>
  new Response(body, { headers: { "content-type": "text/html" }, ...init });
const status = (code: number, headers: Record<string, string> = {}): Route => () => new Response(null, { status: code, headers });

function setup(routes: Record<string, Route>, addresses: Record<string, string[]> = {}) {
  const calls: string[] = [];
  const deps: FetchDeps = {
    userAgent: "VouchBot/1.0 (+https://vouch.example/bot)",
    sleep: async () => undefined,
    resolve: async (host) => addresses[host] ?? ["93.184.216.34"],
    fetch: (async (url: string) => {
      calls.push(url);
      return (routes[url] ?? (url.endsWith("/robots.txt") ? status(404) : status(404)))();
    }) as typeof fetch,
  };
  return { deps, calls };
}

const PAGE = "https://jobs.example.com/p/1";

describe("fetching a pasted page", () => {
  it("reads a public page after robots.txt", async () => {
    const { deps, calls } = setup({ [PAGE]: html() });
    expect(await fetchPage(PAGE, deps)).toEqual({ status: "ok", html: "<h1>Job</h1>", url: PAGE });
    expect(calls).toEqual(["https://jobs.example.com/robots.txt", PAGE]);
  });

  it.each([
    ["U1 other scheme", "file:///etc/passwd"],
    ["U2 loopback", "http://127.0.0.1/"],
    ["U2 metadata", "http://169.254.169.254/latest"],
    ["U6 credentials", "https://a:b@example.com/"],
    ["U7 port", "https://example.com:8080/"],
    ["U8 not a URL", "hello"],
  ])("rejects %s without a request", async (_case, url) => {
    const { deps, calls } = setup({});
    expect((await fetchPage(url, deps)).status).toBe("rejected");
    expect(calls).toEqual([]);
  });

  it("U3 rejects a public name that resolves privately", async () => {
    const { deps, calls } = setup({}, { "jobs.example.com": ["93.184.216.34", "10.0.0.5"] });
    expect((await fetchPage(PAGE, deps)).status).toBe("rejected");
    expect(calls).toEqual([]);
  });

  it("U4 rejects a redirect to a private address at that hop", async () => {
    const { deps } = setup({ [PAGE]: status(302, { location: "http://192.168.0.1/" }) });
    expect((await fetchPage(PAGE, deps)).status).toBe("rejected");
    const named = setup({ [PAGE]: status(302, { location: "https://inside.example.com/" }) }, { "inside.example.com": ["10.1.1.1"] });
    expect((await fetchPage(PAGE, named.deps)).status).toBe("rejected");
    expect(named.calls).not.toContain("https://inside.example.com/");
  });

  it("U5 gives up on a redirect loop", async () => {
    const { deps } = setup({ [PAGE]: status(302, { location: PAGE }) });
    expect(await fetchPage(PAGE, deps)).toMatchObject({ status: "needs_input", reason: expect.stringContaining("redirects") });
  });

  it.each([403, 401, 429, 999])("P2 does not retry a %i", async (code) => {
    // Response only allows 200–599, so 999 is faked on the object.
    const route: Route = () => Object.defineProperty(new Response(null, { status: 403 }), "status", { value: code });
    const { deps, calls } = setup({ [PAGE]: route });
    expect((await fetchPage(PAGE, deps)).status).toBe("needs_input");
    expect(calls.filter((u) => u === PAGE)).toHaveLength(1);
  });

  it("P3 says a missing posting is gone", async () => {
    expect(await fetchPage(PAGE, setup({}).deps)).toMatchObject({ reason: "This posting seems to be gone." });
  });

  it("P4 retries a server error once", async () => {
    const { deps, calls } = setup({ [PAGE]: status(503) });
    expect((await fetchPage(PAGE, deps)).status).toBe("needs_input");
    expect(calls.filter((u) => u === PAGE)).toHaveLength(2);
  });

  it("P5 treats a failed or timed-out request as unreadable", async () => {
    const { deps } = setup({});
    deps.fetch = (async () => Promise.reject(new DOMException("timeout", "TimeoutError"))) as typeof fetch;
    expect((await fetchPage(PAGE, deps)).status).toBe("needs_input");
  });

  it("P6 stops reading at 3 MB", async () => {
    const { deps } = setup({ [PAGE]: html("x".repeat(3 * 1024 * 1024 + 500)) });
    const result = await fetchPage(PAGE, deps);
    expect(result.status === "ok" && result.html.length).toBe(3 * 1024 * 1024);
  });

  it("P7 refuses non-HTML", async () => {
    const { deps } = setup({ [PAGE]: html("%PDF", { headers: { "content-type": "application/pdf" } }) });
    expect((await fetchPage(PAGE, deps)).status).toBe("needs_input");
  });

  it("P8 decodes the declared charset", async () => {
    const route: Route = () => new Response(new Uint8Array([0x63, 0x61, 0x66, 0xe9]), { headers: { "content-type": "text/html; charset=iso-8859-1" } });
    expect(await fetchPage(PAGE, setup({ [PAGE]: route }).deps)).toMatchObject({ html: "café" });
  });

  it("P9 does not fetch what robots.txt disallows", async () => {
    const { deps, calls } = setup({ "https://jobs.example.com/robots.txt": () => new Response("User-agent: *\nDisallow: /p/"), [PAGE]: html() });
    expect((await fetchPage(PAGE, deps)).status).toBe("needs_input");
    expect(calls).not.toContain(PAGE);
  });

  it("P9 stays away when robots.txt can't be read", async () => {
    const { deps, calls } = setup({ "https://jobs.example.com/robots.txt": status(500), [PAGE]: html() });
    expect((await fetchPage(PAGE, deps)).status).toBe("needs_input");
    expect(calls).not.toContain(PAGE);
  });

  it("P10 never fetches LinkedIn", async () => {
    const { deps, calls } = setup({});
    expect((await fetchPage("https://www.linkedin.com/jobs/view/1", deps)).status).toBe("needs_input");
    expect(calls).toEqual([]);
  });
});

describe("robots.txt", () => {
  const file = "User-agent: other\nDisallow: /\n\nUser-agent: *\nDisallow: /private\nAllow: /private/jobs\nDisallow: /*.pdf$\n";

  it.each([
    ["/jobs/1", true],
    ["/private/x", false],
    ["/private/jobs/1", true],
    ["/a/b.pdf", false],
    ["/a/b.pdf?x=1", true],
  ])("%s → %s", (path, allowed) => {
    expect(isAllowed(file, path)).toBe(allowed);
  });

  it("prefers a group naming us, and an empty Disallow allows all", () => {
    expect(isAllowed("User-agent: *\nDisallow: /\n\nUser-agent: VouchBot\nDisallow:\n", "/x")).toBe(true);
    expect(isAllowed("", "/x")).toBe(true);
  });
});
