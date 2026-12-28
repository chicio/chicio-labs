---
schemaVersion: 1
id: 01a2bd01-0e72-7dc9-97b0-ccef327afdfc
title: reference-page-limiter-makeup-gain
summary: a listening/reference page with a DynamicsCompressorNode "limiter" boosts everything by Web Audio's automatic makeup gain (+3.42 dB at threshold -6, ratio 20, knee 0); a "copy its numbers" chain without it ships quieter than what was approved by ear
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

When a plan says "copy the reference page's numbers" for sound, read the page's master path, not only the variant
function. A `DynamicsCompressorNode` used as a safety limiter is NOT transparent below its threshold: the Web Audio spec
applies an automatic makeup gain, `(1 / fullRangeGain) ^ 0.6`. With threshold -6 dB, knee 0, ratio 20 that is
+3.42 dB on every signal, measured identically in Chromium and WebKit (a -30 dBFS sine reads -26.58 through it).

The tell: the implementer's measured levels sit a steady ~3 dB under the plan's figures on every preset, while the
relative levels (boom vs room, preset vs preset) match the page. Reproduce the page's own numbers by running its
measurement script on the page (the listening pages keep a `check.cjs` beside the template), then measure the shipped
chain with the SAME windows (seconds after start, mono downmix like an AnalyserNode) in an OfflineAudioContext; the
gap equals the makeup gain.

**Why:** Matrix sound follow-up 4 (Rain Sound F3, 2026-12-11): the plan's "-30 Classic / -27 Overload within ±3 dB" came
from a page whose limiter added 3.42 dB; the chain shipped at -32/-30, Overload outside the tolerance, and the
implementer reported the numbers without flagging it.

**How to apply:** any sound diff with a loudness target taken from a scratchpad listening page. Direction for the fix:
put the missing gain on the feature's own output, never on the shared engine master (other sounds share it).
Related: [[web-audio-loudness-like-for-like]], [[audio-hook-review-checks]].
