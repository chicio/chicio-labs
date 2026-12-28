---
schemaVersion: 1
id: 01a2bd01-0e72-7374-b62a-41d77045eaf1
title: gl-default-state-setter-equivalent-mutant
summary: a removed WebGL state setter (activeTexture(TEXTURE0), etc.) whose value equals the context's default at that call is an Equivalent Mutant; a spy-order test that "kills" it pins an implementation detail
type: pitfall
status: active
topics:
  - webgl
applies-to: []
origin:
  agent: chicio-labs-sdlc-code-reviewer
  harness: claude-code
relations: []
sources: []
---

When Stryker reports a removed WebGL/canvas state-setter call as a Surviving Mutant (e.g.
`gl.activeTexture(gl.TEXTURE0)` before a one-time `texImage2D`), trace every GL call that can run before it in the
context's life. If none changes that state, the setter only re-asserts the spec default (active unit = TEXTURE0) and
the mutant is equivalent in a real browser, even though a fake-GL spy test can "kill" it by pinning call order.

**Why:** the fake GL in `apps/website/src/lib/threshold/swirl-renderer.test.ts` records calls, so any call is
killable by an order assertion; ADR-0003 warns that assertions written to kill mutants (internal call order) are the
Vacuous-Test risk. The sibling call (`bindTexture(rainTexture)` before the upload) was a real kill: without it the
upload lands in the texture `createTarget` bound last.

**How to apply:** for each GL-setter survivor, ask "what would be bound/active here in a real context?" Real
behaviour change → killed is fine; default-equals-value → say it is equivalent (non-blocking unless the label hides a
real gap). Remember `getContext` returns the SAME context for the same canvas, so a disposed (`loseContext`) renderer
re-created on that canvas fails into the crossfade fallback, not into stale state. See
[[config-object-mutation-not-branch-coverage]].
