---
schemaVersion: 1
id: 01a2bd01-0e72-7af5-b422-abde807ac3b5
title: codegraph-index-is-repo-root-not-worktree
summary: A linked worktree using the main CodeGraph index can show stale source or omit files unique to the worktree. Verify changed files against the actual checkout.
type: pitfall
status: active
topics: []
appliesTo: []
origin:
  agent: chicio-labs-sdlc-code-reviewer
  harness: claude-code
relations: []
sources: []
---

When a linked worktree relies on the main checkout's CodeGraph index, navigation may describe a
different revision. This happened under both `.claude/worktrees/` and `.worktrees/`. A newly added
fixture returned no matching symbols. A missing result alone cannot establish that the file is absent.

Observed: explore returned the pre-change `dropdown-menu.tsx` (still containing `DropdownMenuEntry`
and `role="menu"`) while the worktree file had already deleted them — enough to produce a completely
wrong review.

**How to apply:** start with CodeGraph for navigation. Confirm the worktree root and base revision,
then inspect the actual diff, uncommitted changes and worktree files. Verify important callers against
that revision too. A separate, current worktree index may give different results.
