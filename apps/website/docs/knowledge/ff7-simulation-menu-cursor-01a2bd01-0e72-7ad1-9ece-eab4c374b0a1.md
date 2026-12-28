---
schemaVersion: 1
id: 01a2bd01-0e72-7ad1-9ece-eab4c374b0a1
title: ff7-simulation-menu-cursor
summary: materia-ui/ui-sdk listbox quirks hit by the always-visible Simulation menu and one-cursor work (WU10, 2026-12-10)
type: implementation
status: active
topics: []
applies-to: []
origin:
  agent: chicio-labs-sdlc-implementer
  harness: claude-code
relations:
  - type: related-to
    target: 01a2bd01-0e72-70a3-a920-2331768515cc
sources: []
---

- `@ui-sdk/react/listbox` real focus on an option updates `data-highlighted` (via `focusin`) but does NOT call `onHighlight`; only arrow navigation does. Drive anything that must follow the cursor (the cover) from a React `onFocus` on the wrapper, mapping the option by its DOM index (`focused-option-index.ts`), not from `onHighlight`.
- A controlled `value` that equals the pressed option never fires `onValueChange` (`choose()` returns early). The menu marks its section with `value={section}` (aria-selected) and catches re-choosing it itself: click noted in capture, acted on in bubble (ui-sdk's `press` re-focuses the option after capture); keys acted on in capture.
- `press` focuses the pressed option before choosing, so a jump that moves focus must do it after the click handler (effect on remount), never inside capture.
- Hover hand off: materia's `.mako-list-item:hover:before` and `[data-selected]:before` are overridden in simulation-screens.css with higher-specificity `:not(:focus-visible):not([data-highlighted])` selectors; cursor = `[data-highlighted]`.
- Real data order differs from the unit fixtures (first Item is RoboCop 1988, FF VIII exists): e2e must not assume fixture names.
- `next build` type-checks `e2e/`; a half-edited spec fails the build.

**Why:** these cost debugging time and are invisible in jsdom-only runs. **How to apply:** before touching Simulation lists/menus, check these first.

- Hand rules in simulation-screens.css use `:not(:focus)` (not `:not(:focus-visible)`) to suppress the button hover hand, with a `:focus` hand on location-bar buttons: a mouse click focuses a button without focus-visible, which used to leave zero hands.
- Scratch-merge e2e (2026-12-10): after WU9 merged, "asks the sound question and opens the Main menu once it is answered" fails (terminal stuck on "loading…") only when it runs right after the Esc-backs-out test; passes alone and after other tests. Unresolved, in WU9's entry-terminal territory.
