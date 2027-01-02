---
name: sdlc
description: Run the Chicio Labs development process for a feature or bug fix when explicitly requested. Plan with the user, delegate implementation and independent review, verify delivery evidence and prepare a pull request.
---

# Chicio Labs SDLC

Use this project skill only for an explicitly requested SDLC run. The main thread orchestrates.
Use the repository's native Codex roles. Never simulate delegation. Keep the requested scope and
permissions. Report missing capabilities and stop if a mandatory responsibility cannot be fulfilled.

### Planning and permissions

Confirm the repository, branch, pending changes, available roles, dependencies, check prerequisites and
Git permissions. Report missing environment keys by name only. Request native permissions for an operation
when available. A Permission Request never authorizes a policy exception or consumes a review round.

Use explorer for features and bug-investigator for fixes. Retrieve relevant Knowledge Notes and
check them against the current source. Lead planning in the main thread after discovery.

- Features require both `grilling` and `domain-modeling`. Use the exploration report to interview the
  owner in rounds and resolve open design decisions together. Wait for answers between rounds.
- Fixes require `domain-modeling` during diagnosis review. Confirm the root cause and regression test
  with the owner. A declined diagnosis ends the run.
- If a required skill is unavailable, report it and stop before implementation.

Read `GLOSSARY-MAP.md` before editing. As terms settle, update the relevant context's `GLOSSARY.md`.
Offer an ADR only for a hard-to-reverse trade-off that would surprise a future reader without context.
Record agreed ADRs in that context's `docs/adr/` or the root `docs/adr/` for cross-context decisions.
Respect file permissions and ask before expanding scope. Verify documentation changes before closing
the gate. If no terms or decisions qualify, say so. Capture remaining decisions in the plan.

Present intent, acceptance criteria, risks, architecture and the Work Unit Graph at the Human Gate.
Stop for explicit approval before implementation. Only an approved proposal becomes the Approved Plan.
Plan a nonempty Work Unit Graph with unique IDs, owned files and dependencies. Reject unknown dependencies,
cycles and concurrent writes to the same files. Reorganize the graph within the Approved Plan as needed.
Escalate changes to scope, architecture or acceptance criteria. Recheck all affected units after amendments.

### Independent review and checks

Use implementer for implementation and fixes. Run Unit Checks on each Work Unit and require an
independent code-reviewer assessment with the Approved Plan, actual diff, tests and mutation evidence.
With one Work Unit the independent Integration Review can cover both scopes if it explicitly evaluates both.
Keep reviewers separate from authors, with fresh context. Require tests for specified behavior. Label
Surviving Mutants per ADR-0003 and preserve prior rounds. A surviving specified behavior or a Vacuous Test
blocks delivery. No mutation score threshold.

Have gate-runner verify the combined revision. Require code-reviewer to assess integration
risks. Request e2e-sentinel for UI changes. Rerun affected checks after changes. Record the revision,
evidence and outcomes. Only an inapplicable check can be skipped. Missing results are Unavailable.
Require an explicit `incompleteTasks` list in the validation report. Missing or nonempty lists
prevent convergence. Report failed and unfinished tasks separately and verify gaps before claiming
that an exception covers every remaining issue.
When another session supplies evidence, confirm the revision and all uncommitted file hashes before reuse.
Resolve blocking findings by ID through a fix or one reasoned rebuttal and independent re-review.
Default budgets are 2 Unit Review rounds and 2 integration rounds.

### Decisions and delivery

Escalate disputed findings, missing prerequisites and exhausted rounds with evidence. Ask for direction
to continue, replan, or accept a documented eligible exception. Preserve work and report Blocked when
a decision is pending, or Failed for unsuccessful execution. Resume using verified evidence only.

Plan approval alone does not grant an exception. Verify explicit approval of the specific failure
and its scope before recording an exception. If unclear, ask the owner and keep delivery Blocked.

Reserve Converged for satisfied requirements. For Accepted with Exceptions name the approver, decision,
reason and original outcomes in the PR. Exceptions may cover acknowledged risks, verified pre-existing
failures or unavailable environment checks. Never waive missing independent review, ignored requirements,
critical introduced vulnerabilities or fabricated evidence. Never turn a failed check into a pass.
Open a PR only when authorized and the change is Converged or explicitly Accepted with Exceptions.
Never merge. Preserve candidate findings even after failure. Pending curation does not change the verdict.

### Required commands

- Unit Checks include `npm run lint`, `npm run validate-architecture`, `npm run typecheck`, `npm run test:run`.
- Full Checks include Unit Checks plus `npm run knip`, `npm run build`.
- For changes to UI, routes or flows also run `npm run test:e2e`.

## 1. Intake and discovery

Read AGENTS.md, the Agentic Delivery glossary, relevant ADRs and rules. Route pure editorial work to
Website Content. A stack trace, failing reproduction or `--fix` selects fix mode. Otherwise explore.
Use CodeGraph first. Search shared knowledge and verify relevant evidence against this checkout.

Use a dedicated Git worktree on a feature branch off freshly fetched origin/main by default.
Reuse an assigned isolated worktree. Only use the current checkout when explicitly requested with
`--in-place`. Never commit on main. Protect unrelated edits. Run npm install from a new worktree root
and check the local index and build environment before dispatch. Never print or copy credentials.

Delegate discovery to explorer or diagnosis to bug-investigator. Provide absolute paths, scope,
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

Run ready units in dependency order. Use at most 3 concurrent writers, each with a
separate branch, writable worktree and dependencies. Fall back to serial execution on the pipeline
branch if isolation is unavailable. Merge only approved branches. Stop dependents on any unresolved
blocker or conflict. Never silently omit a unit.

Delegate each unit to implementer with the plan and exploration paths, base SHA, branch,
absolute worktree, owned files and expected tests. Ask for the implementation report and scoped
commits. For fixes start with a failing regression test. Run Unit Checks and, where applicable,
`npm run test:mutation -- --changed <base-sha>`. Track each round's survivors, dispositions and
replacements. Distinguish skipped from runner errors. Never invent passing checks.

Delegate a fresh code-reviewer for Unit Review with the diff range, plan, test and mutation evidence.
Use the review contract. On blocking findings send IDs to implementer for a fix report, rerun
checks and obtain another independent review. Escalate a reasserted rebuttal or exhausted budget.
Do not spend review rounds on permission failures. Record decisions before continuing.

## 3. Integrate

On the combined branch ask gate-runner for the validation report. Delegate Integration Review to
a fresh code-reviewer with the entire diff, Approved Plan and evidence from all units. Ask
e2e-sentinel for the visualReview report when UI, routes or flows changed. Treat a missing Live QA
report as Unavailable. Fix via implementer, repeat Full Checks and re-review the new revision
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
