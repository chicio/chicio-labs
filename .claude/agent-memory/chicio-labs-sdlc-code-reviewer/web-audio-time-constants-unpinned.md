---
name: web-audio-time-constants-unpinned
description: StrykerJS never mutates numeric literals, so Web Audio time constants (setTargetAtTime tau, a release setTimeout) asserted via expect.any(Number) or with no timer advance survive a 0 mutant; "no click" / "disconnect after the fade" plan claims need hand-made numeric mutants
metadata:
  type: feedback
---

When a plan says a sound "glides without a click", "fades out" or "is disconnected after the fade", look at how the
tests pin the numbers. StrykerJS has no numeric-literal mutator, so a clean mutation report says nothing about them.
Typical gaps: `param.setTargetAtTime(x, expect.any(Number), expect.any(Number))` (a tau of 0 is an instant jump, i.e. a
click), and a test named "keeps every node connected until the fade has run" that never advances the fake timers (it
only kills a synchronous disconnect; `setTimeout(..., 0)` passes it).

**Why:** Matrix sound follow-up Integration Review (2026-12-11): `rain-sound-chain.ts` DELAY_GLIDE_TIME_CONSTANT=0,
FADE_OUT_TIME_CONSTANT=0 and RELEASE_AFTER_MS=0 each left all 83 player + request-hook tests green, while the plan
said "glides ... without a click" and "the nodes are disconnected afterwards". The implementer's 9 survivors were all
correctly equivalent; the real gap was invisible to Stryker.

**How to apply:** for every audio constant the plan describes perceptually, set it to 0 in a design-system shadow tree
and run the sound tests (copy `packages/matrix-design-system/{src,vitest.config.ts,vitest.setup.ts,package.json,tsconfig.json}`
to the scratchpad, symlink the package's `node_modules` inside and the root `node_modules` one level up, run the
worktree's `node_modules/.bin/vitest run --root <shadow>`). Sanity-check the harness with a synchronous-disconnect
mutant first. Demand a lower bound on tau and a timer advance past the fade before the "still connected" assertion.
Related: [[verify-mutation-claims-in-a-shadow-src-tree]], [[config-object-mutation-not-branch-coverage]],
[[audio-context-gesture-probe]].
