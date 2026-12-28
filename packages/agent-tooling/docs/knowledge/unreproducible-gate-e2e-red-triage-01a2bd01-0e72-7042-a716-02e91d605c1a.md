---
schemaVersion: 1
id: 01a2bd01-0e72-7042-a716-02e91d605c1a
title: unreproducible-gate-e2e-red-triage
summary: "a gate e2e red you cannot reproduce: recover the failure's aria snapshot from the implementer's transcript (the gate's rerun overwrites test-results), read the gate's real worker count, and count how many tests take the failing branch before calling it a random flake"
type: pitfall
status: active
topics:
  - e2e
applies-to: []
origin:
  agent: chicio-labs-sdlc-code-reviewer
  harness: claude-code
relations: []
sources: []
---

When the gate-runner reports one intermittent e2e failure ("passed on rerun"), do this before you rule on it:

- **The evidence is gone from the gate's folder.** Its single-test rerun writes into the same `outputDir`, so
  `/tmp/sdlc-checks/<branch>/rN/test-results/` holds no error-context. If a Unit Review flagged the same failure, the
  implementer's `agent-*.jsonl` transcript usually contains the error-context aria snapshot. Grep it for the test name.
  The snapshot shows how far the app got. On the FF7 Simulation (2026-12-10) the page's nav links were still in the
  tree, so the app root was never `aria-hidden` and the host had never mounted. The panel read `loading…`, which put
  the stall between the asset load and the View Transition's update callback.
- **Read the gate's own Playwright config** (`/tmp/sdlc-checks/<branch>/rN/playwright.r*.cjs`). Its prose said "under
  the full parallel run", but the config had `workers: 1`. Parallel load was not the explanation.
- **Count the branch population.** All 3 observed failures were in the only 2 tests that answer the sound question
  with Y. About 25 other openings answer N and never failed. Random chance would give p ≈ (2/27)^3. Then diff what the
  change moved on that branch's timing. Revision 3 moved the Prelude's `play()` from host mount to the end of the way
  in, which is exactly when those tests end and their context closes. Earlier gate runs, with the old timing, were green.
- **Reproduce on your own port with your own `outputDir`.** Run the pair in order, then the full suite serially, then a
  `--repeat-each` stress. When none of it reproduces, keep the red check blocking (it is the gate's verdict). Hand the
  implementer the stage evidence and a discriminator (for example, whether `html[data-threshold]` is set while stuck),
  not a guess dressed up as a cause.

**Why:** without the snapshot and the branch count, an unreproducible red reads as "flake, rerun". Here it was the only
signal left about a Revision-specific timing change.

**How to apply:** at any Integration Review whose Full Checks carry one red e2e marked intermittent. Related:
[[prior-round-findings-in-workflow-journal]], [[e2e-reuse-existing-server-stale-app]], [[e2e-launch-timeout-flake]].
