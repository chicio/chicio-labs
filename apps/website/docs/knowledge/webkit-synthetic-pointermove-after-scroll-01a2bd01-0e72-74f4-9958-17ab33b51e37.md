---
schemaVersion: 1
id: 01a2bd01-0e72-74f4-9958-17ab33b51e37
title: webkit-synthetic-pointermove-after-scroll
summary: hover-focuses-option lists that also scroll from the keyboard lose the cursor in WebKit (it repeats the last pointermove after content scrolls under a parked pointer); CI is Chromium-only, so only a unit test with a repeated same-coordinates pointerMove guards it
type: pitfall
status: active
topics: []
applies-to: []
origin:
  agent: chicio-labs-sdlc-code-reviewer
  harness: claude-code
relations: []
sources: []
---

When a list moves focus to the option under the pointer on `pointermove` (the Simulation's `handlePointerMove` in
`use-simulation-screens-store.ts`) AND something scrolls that list programmatically (an arrow-key reveal, an arrival
focus), WebKit dispatches a synthetic `pointermove` at the parked pointer's unchanged coordinates once the content has
scrolled under it. The hover handler then focuses whatever option now sits under the pointer, stealing the keyboard
cursor mid-walk. Chromium does not repeat the move, and `apps/website/playwright.config.ts` runs Chromium only, so
**no CI e2e can catch a regression of the guard**: it rests on the unit tests alone.

What to check in the review:
- the guard ignores a move whose clientX AND clientY both equal the position recorded when the scroll happened (an
  x-only check survives an `&&`→`||` mutant unless a test moves along y only);
- a unit test fires `pointerMove` twice at the same coordinates around a keyboard scroll and asserts the keyboard's
  option keeps focus, then a 1px move takes it back;
- the reset on a real move (`pinned.current = null`) is a bare assignment Stryker never mutates
  ([[gesture-gated-start-listener-leak]]): no test returns to the pinned pixel, so it is untested; minor, since only an
  exact-pixel return is swallowed.
- an e2e walk that clicks a card and then arrows through the next screen parks the pointer over the list: it exercises
  the guard in WebKit only if someone runs it there by hand.

**Why:** seen on the Simulation arrow-key reveal (WU9 of the matrix-sound follow-up 5, 2026-12-12): without the pin,
WebKit jumped focus from option 17 to 3 during the Game Boy Games walk; Chromium was green either way.

**How to apply:** for any hover-to-focus UI that gains programmatic scrolling, ask how the synthetic move is ignored and
find the same-coordinates unit test. Related: [[ui-sdk-listbox-roving-stop-equivalent-mutants]],
[[materia-ui-hand-drawn-in-three-places]].
