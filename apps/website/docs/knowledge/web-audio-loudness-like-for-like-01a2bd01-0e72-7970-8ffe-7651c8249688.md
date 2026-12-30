---
schemaVersion: 1
id: 01a2bd01-0e72-7970-8ffe-7651c8249688
title: web-audio-loudness-like-for-like
summary: Before calling a Web Audio loudness mismatch, match the reference's method; an AnalyserNode downmixes stereo to mono (-3 dB on uncorrelated noise) and a window spanning a fade-in reads ~1.5 dB low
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

A plan that quotes a loudness target ("about -33 dBFS RMS at the master") inherits the method that produced it. The
reference probes in this repo attach an `AnalyserNode` to the master and average `getFloatTimeDomainData` over a few
seconds right after pressing Play. Two things make that read lower than a per-channel RMS of the steady state:

- the analyser downmixes stereo to mono, `0.5 * (L + R)`: about -3 dB when the channels are uncorrelated noise (the Rain
  Sound's two channels are seeded differently);
- the window includes the fade-in (a 1.5 s linear ramp inside a 3.5 s window costs about 1.5 dB).

So a steady-state stereo RMS of -28.6 dBFS is the reference's -33. Measure both ways before reporting a gap: bundle the
real modules with `node_modules/.bin/esbuild <entry.ts> --bundle --format=iife` into a scratchpad page, render them in an
`OfflineAudioContext` in Playwright Chromium AND WebKit, and compute the mono `0.5 * (L + R)` RMS over the reference's
window as well as the per-channel steady state.

**Why:** reviewing the synthesized Rain Sound, a per-channel steady-state measurement came out 4.5 dB louder than the
plan's numbers, outside its ±3 dB tolerance; with the reference's method it matched within 0.6 dB. A blocking finding
built on the first number would have been false.

**How to apply:** any plan or claim with a dBFS figure for sound in `packages/matrix-design-system/src/sound/**`.
Related: [[audio-hook-review-checks]].
