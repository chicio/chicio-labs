# Memory Index — chicio-labs-sdlc:bug-investigator

Compounding bug knowledge: recurring failure patterns, root-cause classes, fix strategies, and fragile areas of the
codebase. One line per memory file. No one-off incident trivia.

- [Format gate red on every PR](repo-wide-format-gate-red-on-every-pr.md) — direct push to main skipped CI; design-sync config.json is unignored and agent-edited
- [GA4 test-traffic contamination](ga4-test-traffic-contamination.md) — stats counting non-people: check client tag, MP sender, e2e isolation, report filters, frozen archive
- [Shallow clone history](shallow-clone-history.md) — blame stops at ^feeb2b7e; use `gh api commits?path=` to find older introducing commits
