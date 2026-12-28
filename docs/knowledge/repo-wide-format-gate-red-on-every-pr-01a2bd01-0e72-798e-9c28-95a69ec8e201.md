---
schemaVersion: 1
id: 01a2bd01-0e72-798e-9c28-95a69ec8e201
title: repo-wide-format-gate-red-on-every-pr
summary: When CI Format (prettier --check .) or another repo-wide gate goes red on main AND every open PR at once, the cause is a direct push to main (local merge commit) that skipped CI; design-sync config.json is the usual unformatted file
type: diagnosis
status: stale
topics:
  - prettier
applies-to: []
origin:
  agent: chicio-labs-sdlc-bug-investigator
  harness: claude-code
relations: []
sources: []
---

Pattern: a repo-wide gate (CI `Format` job = `npm run format:check` = `prettier --check .`) fails on main and on every
open Dependabot PR simultaneously, naming one file. Dependabot PRs are innocent: they rebase onto a red main.

Root-cause class: an unformatted file reached `main` without passing CI. Fabrizio sometimes commits locally on `main`
and later pushes a `Merge branch 'main' of https://github.com/chicio/chicio-labs` merge commit. That push gets CI only
after it lands, and `.husky/pre-push` runs validate-architecture + typecheck + test:run, NOT `format:check`, so nothing
local catches formatting. First seen 2026-10-15: `b76c80cc chore(ai): :robot: design-sync` (made 2026-10-04) sat
unpushed until merge `2a55500a`.

Fast triage:
- `git diff --stat <last-green-sha> <first-red-sha>` shows what actually arrived (for a merge, diff against the
  origin-side parent, not the first parent).
- `git merge-base --is-ancestor <introducing> <last-green>` proves the commit was not in the green run.
- `npx prettier --check <file>` and `npx prettier <file> | diff <file> -` show the exact change.

Fragile file: `packages/matrix-design-system/.design-sync/config.json`. No `.ds-sync` script writes it (they only
read it); it is edited by hand or by the design-sync session's agent (validator messages say "Merge into
cfg.overrides…"), which never runs prettier. `.prettierignore` ignores `.ds-sync/` and `ds-bundle/` but NOT
`.design-sync/`. The usual offender is an array that grows past printWidth 120 (JSON uses tabWidth 2); a single long
string over 120 is fine, prettier cannot wrap it. Reformatting is safe for the converter: its grade hashes
(`.ds-sync/lib/sync-hashes.mjs`) canonicalize parsed values, so whitespace does not invalidate sourceKeys.

**Why:** recognising this shape skips a per-PR investigation; the fix is on main, never in the PRs.
**How to apply:** fix on main (reformat; the durable guard is `format:check` in pre-push or ignoring
`.design-sync/config.json`), then the PRs go green on rebase. Verify the paths above still exist before relying on them.
