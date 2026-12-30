---
schemaVersion: 1
id: 01a2bd01-0e72-781b-8a36-4ad23acfc924
title: e2e-search-listbox-flake
summary: apps/website/e2e/search.spec.ts listbox specs (:36, :52) flake under parallel workers, even showing "> no results found_" against a populated index; root cause is index-load lag, re-run serially before blaming the diff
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

`apps/website/e2e/search.spec.ts` specs that type a query and wait for `listbox.getByRole('option').first()` (line 36
"typing a query shows search results", line 52 "selecting a result navigates", query "react native") flake under
parallel Playwright workers: the listbox is visible but has no option within 10s. The DOM snapshot can even read
`listbox "Suggestions": "> no results found_"` while `public/search-index.json` is populated.

**Why (root cause, read in code):** `openPaletteWithIndex` waits for the search-index.json *response*, not for the
index to be parsed and loaded. `useSearch` (apps/website/src/components/features/search/use-search.ts) sets `[]`
results for every keystroke typed while `searchIndex` is still unset, and never re-runs the last query when the 1.7 MB
index finishes loading in its transition. Under CPU load the parse outlasts the typing (12 keystrokes x 50ms for
"react native"), so the palette stays on "no results found". It is a harness/hook race, independent of any diff that
does not touch search.

**Tells it is the flake, not a regression:** the failing spec changes between runs (:36 in one, :52 in the next), and
line 44 (identical query "react") passes in the same run. A broken index fails all four consistently.

**How to apply:** re-run serially against the already-built app, e.g. a scratchpad config on another port
(see [[e2e-reuse-existing-server-stale-app]]) with `--workers=1 --repeat-each=2`; all green in ~1s each = flake. Seen
at the traffic-measurement-fixes Integration Review (2026-12-05, load average 6-8): 2 red in the gate, 96/96 serial.
A real fix would make useSearch re-run the current query when the index arrives. Related: [[e2e-command-palette-flake]],
[[e2e-launch-timeout-flake]], [[e2e-in-worktree-webserver]].

**Check first whether the race still exists:** the traffic-measurement-fixes branch (2026-12-05) made useSearch keep
the latest query in a ref and run `searchFor(latestQueryRef.current, loadedIndex)` in the index-load transition. If
use-search.ts has that, "no results found" on a populated index is NOT this race any more: diagnose afresh (the
second consumer, use-terminal-store.ts, also calls useSearch(true, …) and prints "no results" for a `search` run
before the index loads, which that fix deliberately leaves alone).
