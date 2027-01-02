---
name: sdlc
description: Run the Chicio Labs development process for a feature or bug fix when explicitly requested. Plan with the user, delegate implementation and independent review, verify delivery evidence and prepare a pull request.
---

# Chicio Labs SDLC

Use this project skill only for an explicitly requested SDLC run. The main thread orchestrates.
Use the repository's native Codex roles. Never simulate delegation. Keep the requested scope and
permissions. Report missing capabilities and stop if a mandatory responsibility cannot be fulfilled.

{{deliveryPolicies}}

## 1. Intake and discovery

Read AGENTS.md, the Agentic Delivery glossary, relevant ADRs and rules. Route pure editorial work to
Website Content. A stack trace, failing reproduction or `--fix` selects fix mode. Otherwise explore.
Use CodeGraph first. Search shared knowledge and verify relevant evidence against this checkout.

Use a dedicated Git worktree on a feature branch off freshly fetched origin/main by default.
Reuse an assigned isolated worktree. Only use the current checkout when explicitly requested with
`--in-place`. Never commit on main. Protect unrelated edits. Run npm install from a new worktree root
and check the local index and build environment before dispatch. Never print or copy credentials.

Delegate discovery to {{exploration}} or diagnosis to {{diagnosis}}. Provide absolute paths, scope,
relevant note IDs and the request. Save the report in the ignored packages/agent-tooling/.cache/sdlc/
directory for this run. Invoke the installed project skills in the main thread before presenting the plan.

- Feature mode: load and use both `$grilling` and `$domain-modeling` together during the interview.
- Fix mode: load and use `$domain-modeling` when discussing the diagnosis.

Follow the shared planning policy above. Include any glossary or ADR changes in the plan handoff.
Wait at the Human Gate. Preserve findings even if declined. Once approved, save the Approved Plan
beside the report and record the starting SHA.

## 2. Implement and review

Use the [response contracts](./references/responses.json) as reporting instructions. Ask agents for
the corresponding JSON, check required fields, types and allowed values before acting, and request a
correction for invalid reports. Missing or invalid evidence cannot establish success. Do not assume
that the client enforces a schema. Use actual command output and diffs to verify claims.

Run ready units in dependency order. Use at most {{parallelUnits}} concurrent writers, each with a
separate branch, writable worktree and dependencies. Fall back to serial execution on the pipeline
branch if isolation is unavailable. Merge only approved branches. Stop dependents on any unresolved
blocker or conflict. Never silently omit a unit.

Delegate each unit to {{implementation}} with the plan and exploration paths, base SHA, branch,
absolute worktree, owned files and expected tests. Ask for the implementation report and scoped
commits. For fixes start with a failing regression test. Run Unit Checks and, where applicable,
`{{mutationCommand}} -- --changed <base-sha>`. Track each round's survivors, dispositions and
replacements. Distinguish skipped from runner errors. Never invent passing checks.

Delegate a fresh {{unitReview}} for Unit Review with the diff range, plan, test and mutation evidence.
Use the review contract. On blocking findings send IDs to {{implementation}} for a fix report, rerun
checks and obtain another independent review. Escalate a reasserted rebuttal or exhausted budget.
Do not spend review rounds on permission failures. Record decisions before continuing.

## 3. Integrate

On the combined branch ask {{validation}} for the validation report. Delegate Integration Review to
a fresh {{integrationReview}} with the entire diff, Approved Plan and evidence from all units. Ask
{{visualReview}} for the visualReview report when UI, routes or flows changed. Treat a missing Live QA
report as Unavailable. Fix via {{implementation}}, repeat Full Checks and re-review the new revision
within the integration budget. For tooling changes include agents:check and agents:test. Validate
knowledge changes. Resume only from verified Git state, reports and decisions.

## 4. Collect and deliver

Collect sanitized knowledgeCandidates from all available reports and your own findings, including
interrupted runs. Add known origin outside the response. Submit each retryable array once via stdin
to `npm run --silent knowledge -- collect`. Follow AGENTS.md for pending batches, authorized
knowledge-curator delegation, review, separate commit and acknowledgement. Retain the worktree and
pending IDs if recovery is needed. Never edit Claude memory.

Verify final diff, revision and permissions. When authorized, push the feature branch and open a PR
against main using the repository template. Include the Work Unit Graph, check results, mutation
evidence and explicit exceptions. Return the PR URL, actual roles and rounds, evidence and remaining
risks. Otherwise report what is ready and what prevented delivery. Never merge.
