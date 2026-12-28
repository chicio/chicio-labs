---
schemaVersion: 1
id: 01a2bd01-0e72-79b1-9e59-e1442ed1bf88
title: shallow-clone-history
summary: The local checkout is a shallow clone (grafted ~2026-09-22, commit feeb2b7e); git blame stops there — use `gh api repos/chicio/chicio-labs/commits?path=<old path>` for older introducing commits
type: diagnosis
status: active
topics:
  - git
applies-to: []
origin:
  agent: chicio-labs-sdlc-bug-investigator
  harness: claude-code
relations: []
sources: []
---

`git rev-parse --is-shallow-repository` is true for this repository (checked 2026-12-07); `git blame` attributes every
older line to the boundary commit `^feeb2b7e` (a Dependabot bump), which is NOT the introducing change.

To find the real introducing commit without unshallowing the shared (~2 GB) `.git`:

- `gh api "repos/chicio/chicio-labs/commits?path=<path>&per_page=100" --jq '.[] | "\(.sha[0:8]) \(.commit.author.date[0:10]) \(.commit.message | split("\n")[0])"'`
- Walk renames: pre-monorepo (before #537, 2026-08-29) paths have no `apps/website/` prefix; pre-#402 (2026-06-28)
  tracking/consent components lived under `src/components/design-system/organism/`.
- `gh api repos/chicio/chicio-labs/commits/<sha> --jq '.files[] | ...'` gives the patch and `previous_filename`.

**How to apply:** never report `^feeb2b7e` as an introducing change; check shallowness first. Related:
[[ga4-test-traffic-contamination]].
