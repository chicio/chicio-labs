---
schemaVersion: 1
id: 01a2bd01-0e72-7975-b3bf-338cb0d00a24
title: test-fixture-on-a-flagged-content-bug
summary: cross-check the implementer's "pre-existing content bug, left as is" uncertainties against the items the new tests use; an e2e that asserts the buggy path goes red when Fabrizio fixes the content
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

When the implementer reports content bugs it deliberately kept ("Fabrizio owns the photos"), grep the new tests for
those same items. On the Videogames content-in-MDX PR (2026-09-29) the implementer flagged that Super Mario Odyssey's
Gameplay carousel points at `super-mario-bros-wonder/gameplay/*.jpg`, then wrote the e2e "gameplay carousel still
renders" against Odyssey, asserting the Wonder path. The test is green and exercises the behavior, but it pins the
bug: the obvious content fix (Odyssey's own `media/gameplay/1..3.jpeg` exist) turns it red.

**Why:** a correct content fix should never break a behavior test. It also makes the bug look intentional to the
next reader.

**How to apply:** at Unit or Integration Review, read the implementer's `uncertainties`, then grep the diff's
tests/e2e for each named slug. If a test asserts the buggy value, report it (non-blocking unless the plan forbade it)
with the direction "pick an item whose data is correct". Related: [[content-conversion-self-oracle-tests]],
[[e2e-selector-must-be-feature-unique]].
