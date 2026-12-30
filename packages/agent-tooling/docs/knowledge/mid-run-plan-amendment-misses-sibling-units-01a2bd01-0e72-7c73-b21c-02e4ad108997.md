---
schemaVersion: 1
id: 01a2bd01-0e72-7c73-b21c-02e4ad108997
title: mid-run-plan-amendment-misses-sibling-units
summary: a plan amendment made during one Work Unit's review loop lands only in that unit's files; sibling units that already converged keep the old contract (docs, agent defs) — grep every describer of the amended contract at Integration Review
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

When Fabrizio amends the Approved Plan mid-run (between one Work Unit's review rounds), only that Work Unit's fix round
applies it. Sibling Work Units in the same Wave have usually converged already, so their files keep the pre-amendment
contract and no Unit Review can see the drift. Integration Review is the only place it is caught.

Seen on the mutation-testing delivery (2026-12-08): the amendment "a Stryker `Timeout` is also a Surviving Mutant,
suffixed ` (timeout)`; one that loops forever is labelled killed" landed in WU1's runner and package README, but
WU3's `.claude/rules/testing.md` still defined a Surviving Mutant as Survived/NoCoverage only (although the amendment
named that file), and WU2's `implementer.md` / `code-reviewer.md` defined "killed" as "a new test kills it, re-run
confirms it gone", which a loop-forever ` (timeout)` mutant can never satisfy. A WU1 Unit Reviewer had parked the
testing.md gap as a non-blocking "[integration item]".

Stryker detail that makes this bite: its hit limit turns every infinite-loop mutant into `Timeout` within seconds
(`api/dist/src/test-runner/run-result-helpers.js` `determineHitLimitReached`), so loop code yields ` (timeout)`
survivors routinely — `npm run test:mutation -- apps/labs-hub/src/lib/repo.ts:13-32` gives 3 of 4 survivors as
` (timeout)` (emptied loop body, `parent === directory` → false, emptied throw block), in 4 seconds.

**Why:** the amendment's whole point (a Timeout must never read as clean) fails if the agents that label and rule on
survivors don't know the suffix or have no legal label for a loop-forever mutant.

**How to apply:** at Integration Review, read the plan for "Amendment" blocks; for each, grep the contract's key
strings (`(timeout)`, the new field/suffix/rule) across every file of every Work Unit that describes or consumes it,
not just the file the amendment names. Related: [[prior-round-findings-in-workflow-journal]],
[[stryker-mutate-glob-and-related-traps]].
