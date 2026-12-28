---
schemaVersion: 1
id: 01a2bd01-0e72-7168-a1ba-c9ad0417ad92
title: sibling-wu-branch-answers-seam-questions
summary: In a Unit Review, a "file owned by sibling WU, I did not edit it" uncertainty or a suspected cross-unit seam can be checked at once against the sibling's wu/<feature>/wuN branch in the pipeline clone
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

Rule: when a Work Unit reports "D9 needs a line in a file owned by WU11, I left it", or you suspect a sibling unit
depends on behaviour this unit removes, do not park it blindly as an integration item. The sibling branches live in
the same clone: `git branch --list 'wu/<feature>/*'` from the pipeline worktree, then
`git diff <base>...wu/<feature>/wuN -- <file>` and grep for the symbol.

**Why:** on the music-continuity run (2026-12-12) WU10 turned the blog's Next pill into a client-side link and
flagged a README line owned by WU11. Both looked like integration risks (WU11's e2e needed "a full-load link"), but
WU11's branch already documented the prop and its spec injects its own `#full-load` anchor. One grep turned two
speculative notes into verified non-issues.

**How to apply:** read-only `git diff` / `git log` on the sibling branch only; never check it out or run its tests
(parallel reviews share the clone). Report what you found as a non-blocking note so the Integration Review can
skip re-checking it; if the sibling has NOT handled it, say so plainly so the workflow carries it forward.

Related: [[mid-run-plan-amendment-misses-sibling-units]], [[prior-round-findings-in-workflow-journal]].
