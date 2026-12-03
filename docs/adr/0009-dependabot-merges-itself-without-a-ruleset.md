# Dependabot patches and minors merge themselves, and `main` still has no ruleset

A Dependabot PR is squash-merged as soon as CI is green on its head commit, if every update in it is a patch or a
minor. A workflow does it (`dependabot-auto-merge.yml`, a `workflow_run` on CI), not GitHub's auto-merge: auto-merge
needs a required status check, a required check also gates direct pushes, and `release-website.yml` pushes its bump
commit and tag as `github-actions[bot]`, which cannot bypass a ruleset on a repository owned by a personal account
([ADR-0005](0005-no-dependabot-auto-merge.md), which this supersedes). Majors still wait for a human, because a
rendering change such as a mermaid major passes every gate while shipping a visible regression.

## Consequences

- The merge is a `GITHUB_TOKEN` push, which triggers no workflow. The workflow therefore dispatches `ci.yml` on `main`,
  so the merge commit gets the green E2E check `release-website.yml` requires, and `pages.yml` when a `package.json`
  changed.
- `rebase-strategy` is back to `auto`. A merge usually puts the next PR's lockfile in conflict; Dependabot rebases it,
  and that push's CI run merges it, so the queue drains unattended. It was `disabled` only because PRs piled up while
  merged by hand, and one merge then meant a rebase, a CI run and a Vercel preview per open PR.
- A PR that went stale without conflicting is not rebased, so it can merge onto a `main` newer than the commit CI
  tested. The CI run on `main` is what catches a bad combination.
- Dependabot never rebases a PR someone else has pushed to, so a PR fixed by hand has to be rebased by hand, keeping
  Dependabot's commit: its `update-type` metadata is what the workflow reads.

## Considered Options

- **GitHub auto-merge with a required check**: blocks `release-website.yml`, for the reason above.
- **A merge job at the end of `ci.yml`**: it would read its definition from the PR branch, so a PR raised before the
  job existed could never merge itself, and every other branch would carry a skipped job.
