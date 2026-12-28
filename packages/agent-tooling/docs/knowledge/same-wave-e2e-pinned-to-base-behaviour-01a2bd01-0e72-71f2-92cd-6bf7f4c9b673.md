---
schemaVersion: 1
id: 01a2bd01-0e72-71f2-92cd-6bf7f4c9b673
title: same-wave-e2e-pinned-to-base-behaviour
summary: when the plan gives one Work Unit the e2e spec for a same-Wave sibling's behaviour, a fix round may "repair" it green against the base, pinning the behaviour the sibling removes; diff the spec's entry assertions against the plan, and against the sibling's wu/ branch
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

When an Approved Plan puts two Work Units in the same Wave and assigns ONE of them the e2e spec covering the other's
behaviour ("WU9 writes unit tests, WU10 updates the e2e journeys for WU9's behaviour from the plan"), that spec is
red on the owning unit's tree by construction: the sibling's code is not there until integration. Seen on the
materia-ui Revision 3 (2026-12-10): in the fix round the implementer called those tests "stale against the merged
terminal" and rewrote them to the base behaviour, so the spec asserted the very strings decision 4 removes
(`start simulation? [Y/n]`, the Final Fantasy captions), dropped "Enter with nothing focused", and moved the shared
`entryButton` helper (used by `start()`/`enter()` in EVERY journey) to a button the sibling deletes. Unit-level e2e went
30/30 green; at integration every journey would fail at the entry.

**Why:** "all e2e green on my tree" looks like diligence, and the fix commit's title buries it ("...and follow the
entry terminal in the Simulation e2e"). Nothing at unit level can catch it: the sibling has not merged.

**How to apply:** on any unit that owns a spec covering a same-Wave sibling, grep the spec diff for the strings and
roles the plan says go away or appear, and check the shared helpers' locators against the sibling's branch
(`git show wu/<feature>/<sibling>:<file>`; the branch exists while the Wave runs). Red-at-unit, green-at-integration
is the expected state: tell the implementer to report it, not fix it. Related: [[mid-run-plan-amendment-misses-sibling-units]],
[[breaking-ds-unit-typecheck-red-downstream]], [[prior-round-findings-in-workflow-journal]].
