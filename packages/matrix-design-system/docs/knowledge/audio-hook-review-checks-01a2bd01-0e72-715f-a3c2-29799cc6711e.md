---
schemaVersion: 1
id: 01a2bd01-0e72-715f-a3c2-29799cc6711e
title: audio-hook-review-checks
summary: Sound Preference / HTMLAudioElement hooks — check the play() Promise assumption, gesture-gated autoplay, and a play() that resolves after cleanup
type: pitfall
status: active
topics:
  - audio
applies-to:
  - website
origin:
  agent: chicio-labs-sdlc-code-reviewer
  harness: claude-code
relations: []
sources: []
---

When a diff adds a hook or component that plays audio (`new Audio(src)`, `audio.play()`), check three things no gate sees:

- **`audio.play().then(...)` assumes a Promise.** jsdom's `HTMLMediaElement.prototype.play` is "not implemented" and
  returns `undefined`, so `.then` throws a TypeError inside the effect. Every consumer's RTL test that renders the hook
  at the playing level must stub `Audio`; `Promise.resolve(audio.play())` removes the trap. Ask who renders it next.
- **Autoplay is gesture-gated.** An `Audio` created and played inside a `useEffect` runs outside any user gesture;
  iOS Safari rejects it (`NotAllowedError`) even seconds after a click, and a hook that only retries on
  `visibilitychange` stays silent for the whole session. "Silent on failure" is compliant, but ask the Integration
  Review to confirm the music actually plays on WebKit, or that the host primes the element in the gesture.
- **A play() that resolves after the effect's cleanup** runs its `.then` (a fade-in `setInterval`) on the released
  element. Bounded and silent when the fade self-stops, but look for a `disposed` flag when the callback does more.

**Why:** found reviewing the first Sound Preference hook (`useSoundtrack`, the FF7 Simulation's Prelude); the planned
follow-up (Matrix sound: Terminal beeps, Easter Egg stings, 404 film music with autoplay) adds more of the same.

**How to apply:** any diff touching `packages/matrix-design-system/src/hooks/use-soundtrack*`, `state/sound/**`, or
new audio playback in the Website. Related: [[always-mounted-overlay-stale-hook-state]],
[[early-mounted-autoplay-video-loses-its-head]].
