---
schemaVersion: 1
id: 01a2bd01-0e72-754f-bbeb-0ade98164116
title: prettier-run-from-root-only
summary: Never run `npx prettier --write src` from apps/website; the root .prettierignore is not applied there and ~600 content files get reformatted
type: practice
status: active
topics:
  - prettier
applies-to: []
origin:
  agent: chicio-labs-sdlc-implementer
  harness: claude-code
relations:
  - type: related-to
    target: 01a2bd01-0e72-760e-8d45-43c01a162db6
sources: []
---

Run prettier on explicit file paths or from the repository root (`npm run format`, `npx prettier --write <files>`), never
`npx prettier --write src` with cwd `apps/website`.

**Why:** `.prettierignore` lives at the repo root and is read from the cwd, so from `apps/website` the content `.mdx`
files are not ignored: 602 files were reformatted and, with `git add -A apps/website/src`, nearly committed (2026-12-12,
WU9 of Matrix sound follow-up 5). Recovery was `git reset --hard HEAD~1` on the unpushed commit after copying my own
files aside.

**How to apply:** format only the files you touched (pass paths), check `git status --short` before every `git add`,
and stage by explicit path rather than `-A` on a wide directory.

Related: the Website's e2e verification in a worktree needs `npx turbo run build --filter=website` (not a bare
`next build`, which cannot resolve the `labs-catalog` dist), then `next start -p <free port>` via run_in_background and
a throwaway Playwright config placed inside `apps/website/` (a config outside it cannot resolve `@playwright/test`).
Playwright WebKit never focuses a button on mouse click, so the pre-existing chromium-oriented spec "keeps one hand after
a mouse click on the Sound button" fails there on any branch.
