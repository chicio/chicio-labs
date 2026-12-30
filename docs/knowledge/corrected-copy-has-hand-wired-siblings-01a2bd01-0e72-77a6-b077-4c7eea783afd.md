---
schemaVersion: 1
id: 01a2bd01-0e72-77a6-b077-4c7eea783afd
title: corrected-copy-has-hand-wired-siblings
summary: when a fix replaces a hardcoded section description (terminal manifest, page metadata) with frontmatter, grep the wrong phrase across the other hand-wired surfaces (app/manifest.ts PWA shortcuts, llms.txt, MCP); the regenerated public/filesystem.json and search-index.json belong in the PR (orchestrator commits them)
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

A fix that swaps one hardcoded description for the section's frontmatter usually leaves the same wrong copy in a
sibling surface that is also wired by hand. Seen: the terminal said Art was a "3D and generative art gallery"; the fix
corrected the terminal, but `apps/website/src/app/manifest.ts` (PWA `shortcuts`) still said "Browse 3D art and
generative works". The exploration never found it, so the plan never listed it.

**Why:** hand-wired surfaces (terminal manifest factory, PWA manifest shortcuts, llms.txt, MCP resources) copy prose
independently; no gate compares them to the content frontmatter.

**How to apply:** grep for a distinctive word of the old wrong phrase (e.g. `generative`) across `apps/website/src`,
not the exact string. If it falls outside the Approved Plan's enumerated bugs, report it non-blocking and suggest the
follow-up; do not block on scope the Human Gate did not approve.

Related: `apps/website/public/filesystem.json` and `search-index.json` are git-tracked and rewritten by prebuild on
every build, so they show dirty after any gate-runner build. Fabrizio decided (2026-12-05, PR #894) that they belong in
the PR: the orchestrator commits them at Stage 5. A dirty copy during review is not the implementer's diff and not a
finding; a committed copy that matches the content is expected, not a scope finding. See
[[next-build-injects-claude-md-block]] (those untracked files DO stay out).
