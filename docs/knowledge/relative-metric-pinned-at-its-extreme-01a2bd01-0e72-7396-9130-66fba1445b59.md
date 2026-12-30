---
schemaVersion: 1
id: 01a2bd01-0e72-7396-9130-66fba1445b59
title: relative-metric-pinned-at-its-extreme
summary: A value normalised against the collection's min/max (EXP vs earliest year, Limit vs most items) tested only on the reference member or by bounds survives a wrong-reference-field mutant; fixture survivors on the reference member's input are the tell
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

Rule: when a lib function scores each member relative to a collection-wide reference (share of years since the
earliest `acquiredYear`, share of the member with the most Games), check that some test asserts the exact value of a
member that is NOT the reference. The reference member always scores 100 (or 0), and bounds/relational tests
("within 0..100", "later date scores higher") hold for almost any reference, so they pin nothing about which field
or which member the reference is computed from.

**Why:** in the Simulation's party mapping (WU2 of the FF7 Simulation, 2026-12) the only exact assertion was the
earliest Console (experience 100). Reading the earliest year from `releaseYear` instead of `acquiredYear` passed every
lib and real-data route test. Stryker pointed at it indirectly: a fixture survivor (the reference Console's
`acquiredYear: "1992"` → `""`) labelled "accepted, arbitrary fixture value" — an input no assertion depends on is an
oracle that is not load-bearing.

**How to apply:** for each fixture string survivor in a test helper, ask which derived value it feeds; if it is the
reference of a relative metric, the "accepted" label hides a plan-behaviour gap. Prove it with a hand mutant in a
shadow tree ([[verify-mutation-claims-in-a-shadow-src-tree]]): swap the reference's source field, keep fixture values
where the swapped field differs. Related: [[derived-field-fixture-oracle]], [[data-redundant-filter-guard-equivalent-mutant]].

**The fix brings decoy survivors.** The right fix sets the wrong field (`releaseYear`) to differ from the right one in
the fixture. Those decoy literals then survive Stryker (`"1989"` → `""`), because no source reads them, and
"accepted" is the correct label as long as the emptied decoy STILL differs from the real field. Check it with a
combined mutant (decoy emptied AND the source reading the decoy field): the whole-party test must still fail. It did on
the FF7 re-review, so the decoy survivors were noise, not a gap.
