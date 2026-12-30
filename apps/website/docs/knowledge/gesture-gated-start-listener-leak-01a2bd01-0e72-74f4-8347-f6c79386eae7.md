---
schemaVersion: 1
id: 01a2bd01-0e72-74f4-8347-f6c79386eae7
title: gesture-gated-start-listener-leak
summary: a player that waits on activation listeners and also starts straight away on another path leaks a second session unless EVERY start path drops the listeners; Stryker never mutates a bare call statement, so a one-line cleanup fix reads "no survivors" whether tested or not
type: pitfall
status: active
topics:
  - stryker
applies-to:
  - matrix-design-system
origin:
  agent: chicio-labs-sdlc-code-reviewer
  harness: claude-code
relations: []
sources: []
---

When a lazily started thing (the design system's Rain Sound player, any audio or media started after
`navigator.userActivation.hasBeenActive`) waits for the first gesture through window listeners AND can also start
straight away when the engine already exists, check that every start path removes the waiting listeners. If one path
does not, the next click runs the gesture handler again, builds a second session over the first, and the first is
orphaned: the stop path only stops the session it still holds, so sound keeps playing after "off".

It is reachable without a click on the page's own window. Per the HTML spec, a click inside a child frame (YouTube
embeds, giscus) activates every ancestor, and Storybook's manager activates its preview iframe. A second subscriber can
also reopen the gate while the player waits: a second rain starting to fall, a second holder.

The red-green test sequence: wait, `stubUserActivation(false)` then `activate()` with no event, a gate-open update (a
second subscriber), a click, advance the post-gesture task. Assert one chain (bed sources, buffers), then turn the
preference off and assert no new sources and no timers.

**Stryker blind spot:** it has no statement-removal mutator, so a fix that adds one bare call (`stopListening();`)
generates no mutant on that line, and the fix round reports "no Surviving Mutants" whether a test pins it or not.
Delete the line in a shadow tree ([[verify-mutation-claims-in-a-shadow-src-tree]]) and watch the new test go red.

**Why:** seen on the first-gesture Rain Sound unit (2026-12-11). Round 1 found the double chain by probe. The fix round
added `stopListening()` in `begin()`, and the only proof that its test bites was the hand deletion (4 bed sources
instead of 2).

**How to apply:** for any gesture-gated start, list every path that ends in "build/start". Check each one drops the
listeners and any pending task. Prove each cleanup call by hand-deleting it. Related:
[[media-toggle-pending-play-and-off-override]], [[audio-context-gesture-probe]],
[[reopen-cycle-resets-and-guarded-listener]].
