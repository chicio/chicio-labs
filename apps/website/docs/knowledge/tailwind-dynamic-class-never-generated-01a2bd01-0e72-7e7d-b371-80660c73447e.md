---
schemaVersion: 1
id: 01a2bd01-0e72-7e7d-b371-80660c73447e
title: tailwind-dynamic-class-never-generated
summary: Tailwind only generates classes it finds verbatim in source; a variant prefix held in a constant and joined by template literal (`${touchOnly}:hidden`) never compiles, and className-string tests stay green; prove it with the oxide Scanner, port-free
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

Rule: in every UI diff, grep the className expressions for template literals and constants. Two defects hide there,
and Stryker never flags either (its className ignorer skips everything inside a `className` attribute):

- **A class built at runtime is never generated.** `const touchOnly = "[@media(hover:none)_and_(pointer:coarse)]"`
  plus `` className={`${touchOnly}:hidden`} `` leaves the scanner with no candidate, so the rule is missing from the
  build. A test asserting `className` contains the joined string passes in jsdom and proves nothing: it is a Vacuous
  Test for the CSS behaviour. Seen on the Simulation entry panel (2026-12-10): the plan's "tap to continue" touch swap
  could never appear.
- **A missing space in a concatenation** (`` `... px-3${line ? "pb-3" : ""}` `` gives `px-3pb-3`) silently drops
  both classes. Adding the space is NOT a fix: prettier-plugin-tailwindcss trims the leading space of `" pb-3"` inside
  a template-literal className and re-fuses it on the next `format` (probe: pipe the line through
  `npx prettier --stdin-filepath <worktree>/apps/website/src/components/probe.tsx`, writes nothing). A fix that
  survives is a whole-string ternary (`line ? \`${base} pb-3\` : base`) plus a test asserting both classes separately.

Port-free proof (no build, no `.next`, safe during parallel Unit Reviews): a scratchpad `.mjs` that does
`createRequire("<worktree>/apps/website/package.json")`, then `new (require("@tailwindcss/oxide").Scanner)({ sources:
[{ base: "<worktree>/apps/website", pattern: "**/*", negated: false }] }).scan()` (that is the build's automatic source
detection) and checks the exact candidate is in the list. To show the variant itself is valid, `require("@tailwindcss/node").compile('@import "tailwindcss";', { base, onDependency() {} })` and `.build([candidate])`.

**Why:** lint, typecheck, the suite and the gate all pass; only a real build on the right device shows it.

**How to apply:** the fix is complete literal class names in source (or a co-located CSS rule); a test that can fail
runs the Scanner over the file, or an e2e in a `hasTouch`/`isMobile` context. Related:
[[component-moved-into-ds-css-ownership]], [[globals-css-ul-li-bullet-base-rule]].
