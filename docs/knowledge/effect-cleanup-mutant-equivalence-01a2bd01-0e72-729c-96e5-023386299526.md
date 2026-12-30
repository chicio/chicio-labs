---
schemaVersion: 1
id: 01a2bd01-0e72-729c-96e5-023386299526
title: effect-cleanup-mutant-equivalence
summary: '"equivalent" labels on a removed clearTimeout/cancelAnimationFrame in an effect keyed on props are often false — the stale callback still sets state before the new one; prove it by retiming an existing test with one-line sed in a shadow tree'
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

An implementer labels a mutant that empties an effect's cleanup (`return () => clearTimeout(timer)` →
`() => undefined`) "equivalent" because "React ignores a setState after unmount, and after a dependency change the
later timer wins, so the final state is identical". The final state is identical; the transient one is not: the stale
timer still fires while the component is mounted and writes its value (an aria-live region announced "Loading A"
after the name had changed to B). That is rendered text, so the label is false.

Contrast: a removed `cancelAnimationFrame` whose two callbacks land in the same frame and are batched before React
renders is equivalent in practice; judge the window (a 50 ms timer is reachable, one frame barely is).

**Why:** M4 of the Threshold Unit Review (2026-12-10), proven by retiming the existing "announces again" test
(`advance(100)` → `advance(30)`, expectation → `not.toHaveTextContent(<old name>)`): green on the code, red on the
mutant.

**How to apply:** for each cleanup mutant labelled equivalent, ask "can the deps change while the stale callback is
pending?". If the component's own tests rerender with changed props, the answer is yes. Prove it without writing new
files: copy the test into the shadow tree and retime it with single-line `sed -i ''` edits
([[verify-mutation-claims-in-a-shadow-src-tree]]).
