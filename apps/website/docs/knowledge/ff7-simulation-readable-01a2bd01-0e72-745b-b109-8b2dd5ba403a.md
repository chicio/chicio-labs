---
schemaVersion: 1
id: 01a2bd01-0e72-745b-b109-8b2dd5ba403a
title: ff7-simulation-readable
summary: "WU5 (2026-12-10) gotchas of the readable Simulation: materia Command re-select, DOM-order focus, worktree build/e2e recipe"
type: implementation
status: active
topics:
  - e2e
applies-to: []
origin:
  agent: chicio-labs-sdlc-implementer
  harness: claude-code
relations: []
sources: []
---

Simulation made readable (4:3 frame, Console cards, location bar, Counter, rain pause store).

- materia `Command` (ui-sdk Listbox) does NOT fire `onValueChange` when the already-selected item is activated again: pass `value={null}` (controlled) on a menu whose command must work repeatedly (Consoles focus handoff).
- The screen-change focus effect takes the first `[role=option][tabindex=0]` in DOM order, so the command column must come BEFORE the party window in the DOM (placed with grid-column/row on desktop).
- A parent React `onKeyDown` that calls `preventDefault()` on Escape beats the window keydown listener (React listens at the root); the global handler checks `defaultPrevented`.
- Worktree build: `npm run build --workspace=website` fails (labs-catalog dist missing); use `npx turbo run build --filter=website` with dummy UPSTASH/RESEND/GROQ/CONTACT_EMAIL env. Prebuild rewrites tracked `public/filesystem.json` + `search-index.json`: `git checkout` them. Website vitest needs the design system built first (dist).
- Throwaway Playwright config must live inside apps/website (module resolution of @playwright/test), delete it after.
- `next/image` with `fill` replaces `<img>` (lint warning at max-warnings 0); the design-system `Cursor` blinks regardless of the Motion Preference (LoadSimulation swaps it for a static `_`).
