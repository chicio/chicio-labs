---
schemaVersion: 1
id: 01a2bd01-0e72-7300-92fe-7c86e7549f6e
title: auto-merge-held-list-vs-others-group
summary: a package added to dependabot-auto-merge.yml's never-merge list but left inside dependabot.yml's catch-all `others` group holds the whole group PR for a human; check for a matching exclude-patterns entry (the zod precedent)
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

Rule: when a diff makes `dependabot-auto-merge.yml` refuse a package (the `held` list, added for materia-ui in
December 2026), check `.github/dependabot.yml`. The last group, `others`, matches `"*"` for minors and patches, so
the held package arrives inside the daily grouped PR. The held list then blocks every other patch in that PR until
a human merges it. `dependabot.yml` already records this trap for zod ("Left inside the group it would make every
other package in the group permanently unmergeable") and fixes it with `exclude-patterns`.

**Why:** the auto-merge flow exists to keep the queue at one to three PRs. A young library that releases often
would silently turn the long tail back into manual work.

**How to apply:** for any new held or excluded dependency, check that it is in `others.exclude-patterns` (or in its
own group) as well. If the Work Unit does not own `dependabot.yml`, report it as a non-blocking item for the
Integration Review. At the Integration Review it is blocking: no Work Unit owns the file, so nobody else will fix it
(the materia-ui item was parked in two Unit Reviews and reached Integration unapplied). Related: [[verify-enforcement-claims-against-the-failing-ci-job]].

**Verifying the fix:** Dependabot's group `patterns`/`exclude-patterns` use dependabot-core's WildcardMatcher, where
`*` means zero or more characters, so one `"@scope/pkg*"` entry covers both `pkg` and `pkg-css`. Also check that no
earlier group's patterns catch the package (groups match first-wins), or the exclusion from `others` does nothing.
