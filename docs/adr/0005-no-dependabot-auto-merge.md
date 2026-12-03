# No Dependabot auto-merge, and no ruleset on `main`

Superseded by [ADR-0009](0009-dependabot-merges-itself-without-a-ruleset.md): Dependabot patches and minors now merge
themselves, and `main` still has no ruleset.

Dependabot PRs are merged by hand, and `main` has no ruleset. Auto-merge needs a required status check to wait on, a
required status check gates direct pushes as well as merges, and `release-website.yml` pushes its bump commit and tag
as `github-actions[bot]`, which cannot be added as a ruleset bypass actor on a repository owned by a personal account
("Actor GitHub Actions integration must be part of the ruleset source or owner organization").

## Considered Options

- **Auto-merge with a required check**: blocks `release-website.yml` from pushing, for the reason above. Evaluate mode,
  which would have made this observable before enforcing, is Enterprise-only.
- **A long-lived PAT or a GitHub App as the pushing identity**: would work, but neither is worth it for a queue that
  daily scheduling and the `others` group already keep to one to three PRs. Merging them is a click.
