---
schemaVersion: 1
id: 01a2bd01-0e72-7939-93c1-7ee884ff34b5
title: ds-deletion-leaves-private-helpers
summary: knip runs only in apps/website, so deleting a design-system feature leaves its private helpers (e.g. audio-engine's isAudioRunning) alive, kept "used" by their own tests; grep what the deleted files imported
type: pitfall
status: active
topics:
  - audio
applies-to: []
origin:
  agent: chicio-labs-sdlc-code-reviewer
  harness: claude-code
relations: []
sources: []
---

Only `apps/website` has a `knip` script. When a diff deletes a design-system hook or module, the helpers it alone
imported from a sibling module stay behind, unflagged: their own `*.test.ts` keeps them looking used, and a module not
re-exported from `src/index.ts` is never seen by the Website's knip at all.

Check: for each deleted DS file, `git show <base>:<file> | grep import`, then grep each imported symbol in
`packages/matrix-design-system/src` excluding `*.test.*`. A symbol whose only remaining hits are its definition and its
test is an orphan. Test utilities drift the same way (a `FakeDelay`/`createDelay` kept after the echo chain went).

**Why:** the on/off Rain Sound follow-up deleted `useRainSoundRequest` but left `isAudioRunning`,
`subscribeAudioRunning` and the `statechange` notifier it alone used in `sound/audio-engine.ts`; every gate was green.

**How to apply:** any plan that says "remove X with whatever only it used" or "remove what no caller uses". Inert dead
code is non-blocking unless the plan names it. Related: [[run-knip-in-unit-review]],
[[knip-does-not-ignore-test-files]].
