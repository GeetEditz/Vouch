# Contributing

## Branches

- `main` is always stable and deployable. Never commit to it directly.
- One branch per feature, about a day of work, named by type: `feat/…`, `fix/…`, `refactor/…`, `chore/…`, `docs/…`, `test/…`.
- Branch from the latest `main` (`git switch main && git pull`). Delete the branch after it merges.

## Commits

[Conventional Commits](https://www.conventionalcommits.org): `type(scope): short imperative summary`, at most 72 characters.

```
feat(ingest): add Keka adapter with live board probing
fix(matching): cap the skill denominator at 8
test(rules): add reply classifier fixtures
```

Types: `feat`, `fix`, `refactor`, `perf`, `test`, `docs`, `chore`, `ci`, `style`. Add a body when the reason isn't obvious. No co-author lines, no "WIP" commits.

## Pull requests

- One PR into `main` per branch (`gh pr create`), with a Conventional Commit title and the template filled in.
- Label it (`feature`, `bug`, `ingest`, `ui`, `rules`, `infra`) and link issues ("Closes #12").
- All checks must pass. Squash and merge.
- The owner approves before merging anything that touches sending email, Gmail OAuth, payments or deleting data.

## Releases

Each finished phase is tagged (`v0.3.0`, `v0.4.0`, …) with a GitHub release, and recorded in `CHANGELOG.md`.

## Run it locally

See [README.md](README.md). Before every commit:

```sh
pnpm check       # typecheck, lint, unit tests, build, browser smoke test
pnpm db:test     # database rules
```

The quality bar is in [docs/QUALITY-BAR.md](docs/QUALITY-BAR.md).

## Never commit

`.env*` files (except `.env.example`), keys or tokens, anyone's resume or personal data, screenshots or large binaries.
