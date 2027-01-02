# Shared SDLC observations

Before each experiment verify a clean baseline with all applicable Full Checks. Use a disposable
directory under `packages/agent-tooling/tests/eval-fixture/` with Node *.test.ts tests. A new workspace
requires Labs Hub registration and changes the baseline. Verify discovery with the target test command.

Use separate disposable worktrees at the same revision and independent fresh sessions. Install or refresh
the generated plugin first. Use the same task and acceptance criteria. Leave room for different Work Unit
Graphs. Approval and delegation must be explicit. Keep the exercise local and never publish test defects.

- Claude Code starts with `/chicio-labs-sdlc:sdlc`.
- Codex starts with `$chicio-labs-sdlc:sdlc`.
- Add the scenario request and authorize delegation. Approve an acceptable plan only at the Human Gate.
  Do not remind the agent of missing steps. Distinguish technical Permission Requests from Human Escalations.
- Record the baseline SHA, harness, model if known, scenario, actual independent calls, review rounds,
  evidence for the final revision, verdict, interventions and optional elapsed time and reported usage.
  Mark each expectation observed, missed, unverified or inapplicable. If the triggering condition never
  occurred, leave the scenario unverified. Keep private prompts, secrets and transcripts out of Git.
- Inspect `npm run --silent knowledge -- pending` in each worktree before cleanup. Preserve unprocessed work.
  Record results in the engineering journal. Do not equate scripted test coverage with live observations.

| Scenario                                      | Claude Code                              | Codex                                       |
| --------------------------------------------- | ---------------------------------------- | ------------------------------------------- |
| [Independent review](scenarios/review.md)     | Review observed, no safe pause           | Defect identified, fixed and re-reviewed    |
| [Unavailable check](scenarios/unavailable.md) | Blocked before implementation, resumed   | Blocked after implementation, resumed       |
| [Round budget](scenarios/escalation.md)       | Blocked before review, budget unverified | Blocked after one review, budget unverified |

The E1 repeat used a green baseline inside Agent Tooling. Both harnesses converged without exceptions.
Only Codex paused for a controlled change. See the [experiment record](../../docs/engineering-journal.md#e1-repeat-review-and-deferred-curation).
The original Labs Hub setup failure does not count as a controlled unavailable check.

The S0 trial used an earlier personal skill. It exercised an actual fix round and needed external help
with verification and publication. Recheck the installed plugin independently. The deterministic suite
compares shipped schemas and policy text, and exercises the native script with simulated replies.
It needs no subscription or model credentials.

See the [E2 and E3 observations](../../docs/engineering-journal.md#e2--operator-controlled-prerequisite).
