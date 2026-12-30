---
schemaVersion: 1
id: 01a2bd01-0e72-7575-a942-67b59f57aa31
title: focus-after-click-is-engine-specific
summary: a CSS fix keyed on `:focus` after a mouse click (cursor/hand/indicator styling) holds in Chromium only; WebKit never focuses a clicked button and blurs the old focus, and the e2e runs Chromium alone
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

When a fix makes a visual cursor follow focus after a mouse click (`.x .mako-button:focus:before { opacity: 1 }`,
with a hover rule suppressed `:not(:focus)`), it only works where a click focuses the button. Chromium and Firefox do;
WebKit (Safari, every iOS browser) does not, and it also blurs whatever had focus, so a listbox that clears its
highlight on focusout leaves zero cursors on screen. `apps/website/playwright.config.ts` has one `chromium` project
and WebKit is not installed under `~/Library/Caches/ms-playwright/`, so no check sees it.

**Why:** seen on the FF7 Simulation's "one hand" rule (WU10, 2026-12-10): the round-3 fix for "no hand after a click
on the Sound button" was proven by a Chromium e2e and a file:// cascade probe, both Chromium.

**How to apply:** when a diff ties a cursor or focus indicator to `:focus` after a pointer click, ask what WebKit does
and say so. Block only when the Approved Plan's property names clicks; a plan that names pointer moves and arrow
keys makes it non-blocking. Related: [[overflow-hidden-card-clips-focus-ring]], [[global-overlay-vs-command-palette-shortcut]].
