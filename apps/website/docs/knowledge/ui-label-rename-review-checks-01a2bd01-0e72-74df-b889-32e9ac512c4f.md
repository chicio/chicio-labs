---
schemaVersion: 1
id: 01a2bd01-0e72-74df-b889-32e9ac512c4f
title: ui-label-rename-review-checks
summary: "Reviewing a visible-label rename (Items → Games): inventory the base's non-test occurrences, pin each surface, mind Playwright's substring role-name match"
type: pitfall
status: active
topics:
  - playwright
applies-to: []
origin:
  agent: chicio-labs-sdlc-code-reviewer
  harness: claude-code
relations: []
sources: []
---

For a rename of a visible label across a Simulation/screen (e.g. the FF7 Simulation's Items → Games), do this in order:

1. `git grep -n -i "<old>" <base> -- <owned paths>` excluding `*.test.*`, and filter generic hits (`align-items`,
   `CommandItem`, `counterItems`, a breadcrumb's `items`). Every remaining visible string (menu label, location title,
   listbox `aria-label` in both its plain and templated form) must map to an EXACT assertion in a unit test.
2. Grep the whole repo at HEAD for the old identifiers AND the old CSS class: a layout class shared by a sibling screen
   (Materia used `.simulation-items`) must move with it, or the sibling loses its layout silently.
3. Check whether the renamed value is persisted (localStorage, URL, tracking payload): a stored old value would no
   longer match. The Simulation's section/screen kind is in-memory only.

**Why:** Playwright's `getByRole(..., { name })` is a case-insensitive SUBSTRING match by default, so after a rename
`name: "Games"` also matches `"PlayStation 1 games"`; e2e listbox-name assertions are weaker than they read. The RTL
side (`getByRole` name is exact) is where the real pinning lives.

**How to apply:** rule a rename PASS only once each base occurrence is pinned exactly somewhere; suggest
`exact: true` on e2e role names as non-blocking. A `screenKeyOf`-style `?? ""` StringLiteral survivor on a key used
only for React `key` and same-function equality is a genuine Equivalent Mutant.
