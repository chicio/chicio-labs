---
schemaVersion: 1
id: 01a2bd01-0e72-7264-816a-71130a2cad00
title: controlled-prop-on-permissive-default-provider
summary: a third-party provider whose uncontrolled default is ON (materia-ui SoundProvider defaultEnabled=true) is gated only by the controlled prop; drop it in a shadow tree, since no Stryker mutant touches a JSX identifier prop
type: pitfall
status: active
topics:
  - stryker
applies-to: []
origin:
  agent: chicio-labs-sdlc-code-reviewer
  harness: claude-code
relations: []
sources: []
---

Rule: when the Website wraps a screen in a third-party provider "in controlled mode" (`<SoundProvider
enabled={soundOn}>`), read the library's source for the uncontrolled default. If the default is permissive
(`defaultEnabled = true`), that one JSX prop is the only thing keeping the feature off. Deleting it, or writing
`enabled={true}`, is type-safe and Stryker never generates it (it does not mutate identifier references in JSX).
Every test stays green while the library plays sound at a Sound Preference of "off".

**Why:** found on the Final Fantasy VII Simulation (2026-12-10). The store's `soundOn` derivation was well tested
through the Config switch and the speaker control, but both hand-made mutants of the provider prop survived the
whole simulation suite. The plan's "sound is off until the visitor chooses" depended on it.

**How to apply:** for each provider or wrapper prop the plan names as the gate (sound, motion, theme, analytics
consent), run the drop-the-prop and constant-true mutants in a shadow tree
([[verify-mutation-claims-in-a-shadow-src-tree]]). Direction for the fix: a partial `vi.mock` of the library that
records the prop, or a stubbed browser API the provider touches only when enabled (materia-ui creates an
`AudioContext` only when enabled; its `sharedCtx` is module-level, so mind test order). The same applies to a
component with many same-typed numeric props (`CharacterCard` hp/mp/level/expPercent/limitPercent): swap two in
the shadow tree and use fixtures whose values differ per field. Related: [[lib-tested-wrapper-hop-and-call-site-literals]].
