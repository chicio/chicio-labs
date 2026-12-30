---
schemaVersion: 1
id: 01a2bd01-0e72-7209-9781-592685a22ad5
title: rename-sweep-misses-unowned-files
summary: a plan item "every old-name X goes (code, tests, e2e titles)" is scoped by each Work Unit's Owns list; files nobody owns keep the old name and a now-false test title, and Unit Reviews can only park it, so Integration must grep the whole tree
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

When an Approved Plan renames a concept everywhere ("every Rain Sound name goes, in code, tests, test hooks, comments,
docs and e2e spec names") but each Work Unit only owns a list of files, the sweep stops at the Owns lists. Test files
that merely assert the old concept's absence (a control-panel test, an e2e "has no rain sound switch: the rain sounds
wherever it falls") belong to nobody, keep the old name, and often keep a title that is now FALSE.

A Unit Reviewer cannot block on a file its unit does not own, so it parks it as a non-blocking "[integration item]".
Nothing applies parked items ([[prior-round-findings-in-workflow-journal]]).

**Why:** seen on the Matrix Background Music Integration Review (2026-12-12): `matrix-rain-panel.spec.ts` and
`matrix-rain-control-panel.test.tsx` still said "the rain sounds wherever it falls" after M7.

**How to apply:** at Integration, `git grep -n -i -E '<old name with [ _-]? variants>' <head>` over the whole tree
(exclude agent memory and the files the plan says keep their names, such as committed assets). Any hit the plan's rename
item covers is a blocking plan-item finding, with test titles that now state false behaviour as the strongest evidence.
In the direction, ask for the broadened negative matcher (/sound|music/i) to be scoped to the component's container:
the accepted fix kept a page-wide `page.getByText(/sound|music/i)` on "/", which any future homepage text turns red.
Related: [[mid-run-plan-amendment-misses-sibling-units]], [[narrowing-a-doc-claim-drops-a-manifest]].
