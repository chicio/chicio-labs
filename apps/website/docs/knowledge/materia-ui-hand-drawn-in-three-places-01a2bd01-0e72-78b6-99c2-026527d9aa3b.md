---
schemaVersion: 1
id: 01a2bd01-0e72-78b6-99c2-026527d9aa3b
title: materia-ui-hand-drawn-in-three-places
summary: materia-ui (mako.css) draws the FF7 hand in several places, not only .mako-list-item::before; a "one cursor / exactly one hand" fix scoped to list items leaves the button hover hand and the checked radio's indicator, and an e2e counting only list-item ::before is blind to them
type: pitfall
status: active
topics:
  - e2e
applies-to: []
origin:
  agent: chicio-labs-sdlc-code-reviewer
  harness: claude-code
relations: []
sources: []
---

When a diff claims "exactly one hand is visible" in a materia-ui Simulation, enumerate every hand mako.css can
draw before accepting it: grep `--mako-cursor-url` in `node_modules/@bruceblay/materia-ui/dist/mako.css` and map
each hit to its selector. In the Simulation's screens three apply:

- `.mako-list-item::before` (hover, `:focus-visible`, `[data-highlighted]`, `[data-selected]`) — the one a list fix targets.
- `.mako-button::before` on `:hover` (the location bar's ghost "‹ Back" and "Sound" buttons): a hover-only hand,
  the same pathology as the list hover hand, outside any list.
- `.mako-radio-indicator`, a real element whose background IS the hand, rendered only for the checked radio
  (ui-sdk's indicator `present` = checked): on Config the checked Window Color always shows a hand, so any cursor
  elsewhere (e.g. an always-visible menu) makes two.

**Why:** WU10 of the materia-ui Revision 3 (2026-12-10) switched off the list hover hand and the selected-row hand,
and its e2e `visibleHands` counted only `.mako-list-item::before`, so the property looked proven while Config
(radio + menu) and a hovered location button still drew two hands.

**How to apply:** for any "one hand" / single-cursor claim, check the e2e or unit counter's selector covers all three
sources, and walk Config and the location bar, not only the lists. ui-sdk listbox clears `data-highlighted` two
microtasks after focus leaves the list root, so list-to-list moves are fine. Also count ZERO-hand states: hiding the
button hover hand with `:not(:focus-visible)` leaves no hand at all once a mouse click has focused the button (Chrome
gives a clicked button `:focus`, not `:focus-visible`); `:focus` is the cursor test. Prove the cascade port-free: a
file:// page with mako.css + the site stylesheet and hand-written ui-sdk markup (radio = `button[role=radio]
[data-checked] > span.mako-radio-indicator`), then count `getComputedStyle(el, "::before").opacity` per state.
Related: [[ui-sdk-listbox-roving-stop-equivalent-mutants]].
