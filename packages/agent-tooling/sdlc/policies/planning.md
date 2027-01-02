### Planning and permissions

Confirm the repository, branch, pending changes, available roles, dependencies, check prerequisites and
Git permissions. Report missing environment keys by name only. Request native permissions for an operation
when available. A Permission Request never authorizes a policy exception or consumes a review round.

Use {{exploration}} for features and {{diagnosis}} for fixes. Retrieve relevant Knowledge Notes and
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
