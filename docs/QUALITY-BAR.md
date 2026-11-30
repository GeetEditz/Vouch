# Quality bar (owner, 2026-11-30; applies to all work from now on)

Build like a senior engineer shipping a real product, not a demo.

- **Code:** strict TypeScript (no `any`, no ts-ignore), small focused modules, clear names, no dead code or leftover TODOs, shared logic in `lib/`, zod at every boundary, proper error handling with friendly messages, no `console.log` in committed code.
- **Performance:** Server Components by default, no unnecessary client JS, no N+1 queries, an index for every filter and sort, paginate everything, optimised images, Lighthouse ≥ 90.
- **Reliability:** every worker idempotent and safe to re-run; every external call has timeouts, retries with backoff, and a fallback.
- **Security:** RLS on every table, service key never reaches the client, encrypted tokens, rate-limited Server Actions, sanitised inputs.
- **UI:** pixel-perfect to DESIGN.md, consistent spacing and alignment, every state handled (loading, empty, error, success), keyboard and screen-reader accessible, 375px through desktop, light and dark.
- **Tests:** unit tests for all logic (parsers, matching, classifier, scheduling, limits). **`pnpm check` (typecheck, lint, tests, build) must pass before every commit.**
- **Before reporting a phase done:** review the work critically like a code reviewer, fix what you find, then report honestly what's done, what isn't, and the risks.
