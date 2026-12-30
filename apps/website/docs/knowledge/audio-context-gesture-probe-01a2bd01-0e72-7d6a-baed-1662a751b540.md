---
schemaVersion: 1
id: 01a2bd01-0e72-7d6a-baed-1662a751b540
title: audio-context-gesture-probe
summary: prove a Play button really starts Web Audio on its first click by wrapping window.AudioContext in addInitScript and recording state + navigator.userActivation.isActive at construction, on the built page served port-free; plus how sticky activation behaves across a same-origin navigation (Chromium carries it, WebKit does not)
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

A Play control whose click makes a React effect create the AudioContext (no engine existed before the click) is a
different path from one that resumes an existing context in a capture-phase listener. Unit tests use a fake context
that starts "running", and the e2e asserts only the label, so neither proves the browser let the audio start on the
first click.

**Why:** Matrix sound follow-up (2026-12-11), 404 Rain Sound at level "effects": the probe showed Chromium creates the
context with `userActivation.isActive === true` and state "running" (one click works). At effects and music the context
is created at load, "suspended", and the click resumes it. A Playwright WebKit build (`webkit-2388`) is now in
`~/Library/Caches/ms-playwright/`, and it does enforce the gesture: a context made at load stays "suspended".

**Cross-document activation (measured 2026-12-11, port-free, two static pages on a `page.route` fake host):** after a
click on a same-origin `<a>`, the NEXT document in Chromium reports `navigator.userActivation.hasBeenActive === true`
and a context created at its load is "running" with no new gesture. In WebKit both stay false/"suspended". So a gate on
`hasBeenActive` (follow-up 3's "no audio before the first gesture") does NOT make Chromium visitors click again after a
full-page navigation, and changes nothing in WebKit. Do not raise that as a regression; probe again if a gate reads
`isActive` (transient) instead.

**How to apply:** `node` a script that requires `<worktree>/node_modules/playwright-core`, routes a fake host from the
existing `.next` (the 404 is `.next/server/app/_not-found.html`, served with status 404; `.rsc` for `rsc: 1` requests;
`/_next/static/*` from `.next/static`; the rest from `public/`). In `addInitScript`, subclass `window.AudioContext` to
push `{ state, activation: navigator.userActivation.isActive }` at construction, and wrap
`OscillatorNode.prototype.start` to count notes. Snapshot before and after one click. Confirm the `.next` BUILD_ID
mtime is after the head commit. For a pure browser-policy question, two inline HTML bodies on a fake host are enough.
Related: [[e2e-lazy-mounted-card-needs-scroll]], [[web-audio-time-constants-unpinned]],
[[gesture-gated-start-listener-leak]].
