### Planning and permissions

Confirm the repository, branch, pending changes, available roles, dependencies, check prerequisites and
Git permissions. Report missing environment keys by name only. Request native permissions for an operation
when available. A Permission Request never authorizes a policy exception or consumes a review round.

Use {{exploration}} for features and {{diagnosis}} for fixes. Retrieve relevant Knowledge Notes and
check them against the current source. Agree on intent, acceptance criteria, risk and architecture at the
Human Gate before implementation. Stop for explicit approval. A declined diagnosis ends the run.
Plan a nonempty Work Unit Graph with unique IDs, owned files and dependencies. Reject unknown dependencies,
cycles and concurrent writes to the same files. Reorganize the graph within the Approved Plan as needed.
Escalate changes to scope, architecture or acceptance criteria. Recheck all affected units after amendments.
