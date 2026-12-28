---
schemaVersion: 1
id: 01a2bd01-0e72-7a84-8d1e-ad85ee3fef09
title: gesture-wait-latch-second-start-path
summary: a player that waits on activation listeners while it has no engine must clear them on EVERY path that starts it; sticky activation can arrive with no top-level event (a child-frame click), so begin() can build while the listeners stay and the next click builds a second, unstoppable session
type: pitfall
status: active
topics: []
applies-to:
  - matrix-design-system
origin:
  agent: chicio-labs-sdlc-code-reviewer
  harness: claude-code
relations: []
sources: []
---

Pattern: a singleton (the Rain Sound player) asks for a gesture-gated resource (`getAudioEngine()` returning null
until `navigator.userActivation.hasBeenActive`). While it has none it adds window activation listeners; the listener
creates the resource and schedules the build. A second path, `begin()` on any gate-open update, builds straight away
when the resource is already available. If that path does not also drop the listeners, the next activation event
schedules a second build that overwrites `session`. The first chain and its interval are orphaned, and turning the
Sound Preference off stops only the second one.

The tell: tests cover "listeners removed once it starts" only through the gesture path, plus a separate "starts straight
away when the engine already exists" test that activates BEFORE the player waits, so no test passes through both.

Reachability is narrow but real. Per the HTML spec, an activation in a child frame (a YouTube embed, giscus) also
activates every ancestor, and an activation in the parent activates same-origin descendants (the Storybook manager
over its preview iframe). The page then becomes active with no event on its own window. A gate-open update while
waiting comes from a second `reportRainFalling` (several rains may fall at once, by contract), for example one that
scrolls into view.

**How to apply:** for any "wait for X, then start" latch, list every path that sets the running state and check that
each clears the wait. Probe it in the design-system shadow tree with `stubUserActivation(false)`: hold, fall,
`activate()` with no event, a second `reportRainFalling`, click, `advanceTimersByTime(0)`, then count loop sources and
drops after `writeSound("off")`. Seen in Unit Review WU5 of matrix-sound follow-up 3 (2026-12-11). Related:
[[registry-reregister-flaps-global-gate]], [[dynamic-ssr-false-event-drain-latch]],
[[verify-mutation-claims-in-a-shadow-src-tree]].
