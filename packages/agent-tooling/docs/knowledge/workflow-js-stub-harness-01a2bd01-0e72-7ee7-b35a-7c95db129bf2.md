---
schemaVersion: 1
id: 01a2bd01-0e72-7ee7-b35a-7c95db129bf2
title: workflow-js-stub-harness
summary: claude-plugins/chicio-labs-sdlc/workflows/workflow.js has no tests; prove record/prompt plumbing by running it under stub agents, watch per-round fields overwritten by delta-scoped fix-round reports, and check history+supersedes keys for cross-unit ambiguity
type: pitfall
status: stale
topics: []
applies-to: []
origin:
  agent: chicio-labs-sdlc-code-reviewer
  harness: claude-code
relations: []
sources: []
---

`workflows/workflow.js` is untyped, unformatted and untested (`node --check` on a wrapped copy only proves syntax).
When a diff threads a new field through `runUnit` / `integrate` / the final result, execute it instead of reading it:
strip `export ` from `export const meta`, then `new AsyncFunction('args', 'agent', 'parallel', 'log', src)` from a
scratchpad `.mjs`, with `agent(prompt, opts)` stubbed on `opts.label` (`WU1:implement`, `WU1:review-r1`, `WU1:fix-r1`,
`merge:*`, `full-checks-r1`, `integration-review-r1`) and `parallel = (fns) => Promise.all(fns.map((f) => f()))`.
Print `result.units` and grep the captured prompts.

The recurring bug it exposes: a per-Work-Unit field assigned `record.x = fix.x` after every fix round, where the fix
round's report covers only the lines THAT round changed. Round 1's content (e.g. Surviving Mutant labels) vanishes
from the final result, the next review prompt and the PR; a test-only fix round even flips `ran` to `skipped`.

**Why:** found in the mutation-testing wiring (2026-12-08): one stubbed run showed WU1 "skipped, no Surviving Mutants"
after a fix round although round 1 ran with an accepted and an equivalent survivor.

**How to apply:** for any field the workflow refreshes per round, ask whether the round's producer reports a delta or
the whole Work Unit; if a delta, replacement loses data. Same check for `integrate`'s record across integration
fix rounds. Stub four scenarios (unit fix round, RED integration round, single Work Unit, blocked implementer).

The usual fix (keep a per-round history, plus a `supersedes: "<round> <id>"` key for relabels) has two seams to check:
the key must be unique where it is resolved (at integration every Work Unit has an `implement M1`), and a delta run
that re-reports an earlier mutant under a fresh id, or silently kills one, double-counts or leaves a stale label
unless the restate instruction covers it.
