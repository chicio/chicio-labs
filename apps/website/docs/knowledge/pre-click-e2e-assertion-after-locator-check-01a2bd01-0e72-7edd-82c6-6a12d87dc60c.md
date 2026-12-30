---
schemaVersion: 1
id: 01a2bd01-0e72-7edd-82c6-6a12d87dc60c
title: pre-click-e2e-assertion-after-locator-check
summary: an e2e "nothing yet before the click" assertion placed after any locator check (toBeVisible, toBeAttached) is contaminated in Chromium; CPU throttle x2 turns it red; demand readWithoutGesture in the direction itself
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

In Chromium every Playwright locator check and `page.evaluate` runs as a user gesture, so it sets
`navigator.userActivation.hasBeenActive`. Any code gated on activation (the Rain Sound's `getAudioEngine`, autoplay,
fullscreen) then starts as soon as its own trigger fires, with no click. A spec that does
`goto → expect(heading).toBeVisible() → expect(canvas).toBeAttached() → expect(requests).toEqual([]) → click` passes on
a fast Mac (the trigger fired before the first check) and fails whenever the trigger lands after a check.

Proof recipe, port-free of the gate: `next start -p <free>` over the existing `.next`, a scratchpad Playwright config
whose spec imports the worktree's `e2e/fixtures.ts` by absolute path, and `Emulation.setCPUThrottlingRate` via a CDP
session before `goto`. On the Matrix sound 404 spec (2026-12-11) x1 passed 3/3 and **x2 already failed 3/3** at the
pre-click assertion; a variant reading through a raw CDP `Runtime.evaluate` (poll for the canvas, wait 1.5 s, assert
`hasBeenActive === false`, then assert nothing requested) passed at x1, x4 and x6.

**Why:** I asked in a round-1 direction for "a count of zero before the click" without saying how to read the page;
the fix used locator checks and reintroduced the exact contamination that had already turned CI red once on the same PR.

**How to apply:** when a direction asks for a "before the first gesture" assertion, name the gesture-free read
(`readWithoutGesture` in `apps/website/e2e/rain-sound.spec.ts`) and the `hasBeenActive === false` check in it. When
reviewing any new pre-click e2e assertion, list every Playwright call before the click; one locator check is enough to
make it CI-flaky, and a green gate on a Mac proves nothing. Related: [[audio-hook-review-checks]],
[[gesture-wait-latch-second-start-path]], [[e2e-reuse-existing-server-stale-app]].
