---
schemaVersion: 1
id: 01a2bd01-0e72-73e9-ac4d-363723c45081
title: scoped-silence-request-misses-sibling-sounds
summary: when a plan silences ONE continuous sound under a global overlay ("only the film clip is heard"), check every other continuous sound the same plan adds; the 404 music kept playing under an Easter Egg clip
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

When a plan says an overlay owns the page's sound ("while an Easter Egg is open the Rain Sound is silent ... only the
film clip is heard") and builds a silence request for one named sound, list every other continuous sound the same plan
adds and ask whether it yields too. The Easter Egg overlay and its Triggers (Konami, palette phrases, the Terminal's
`the-one`) are mounted by `LayoutAdditionalContent` in the root layout, so they are live on every page, the 404
included. On the Matrix sound Integration Review (2026-12-11) the overlay silenced the Rain Sound, but the new 404 music
(`useSoundtrack(src, online)`) kept playing under the clip. The overlay store's own comment claimed "the film clip is
the only sound".

**Why:** each Unit Review judged its slice ("asks for Rain Sound silence; nothing else about eggs changes") and parked
the clash "for Fabrizio". Only the whole shows two soundtracks at once, and no test or e2e can hear audio, so nothing
catches it.

**How to apply:** at Integration, grep every `useSoundtrack(`/`new Audio(`/audio-engine caller the diff adds and check
its `active` against each global overlay that claims the sound. Unit tests with a FakeAudio can pin "opening the overlay
pauses it". The accepted fix shape: fold the overlay state into the track's `active` flag (`online && !eggOpen`), not a
pause, so the visitor's last choice (autoplay, pressed Play, Pause) re-applies on close; prove it by reverting `active`
in a shadow tree, which must fail the "pauses on open / plays again on close" tests. The same grep also finds callers
the diff does NOT add (the Simulation's Prelude, `useSoundtrack(preludeUrl, entered)`, from the stacked base PR, keeps
playing under a Konami egg): those are pre-existing, so a non-blocking note for Fabrizio, never a new blocking id in a
re-review round. Related: [[dynamic-ssr-false-event-drain-latch]], [[media-toggle-pending-play-and-off-override]],
[[prior-round-findings-in-workflow-journal]].
