### Independent review and checks

Use {{implementation}} for implementation and fixes. Run Unit Checks on each Work Unit and require an
independent {{unitReview}} assessment with the Approved Plan, actual diff, tests and mutation evidence.
With one Work Unit the independent Integration Review can cover both scopes if it explicitly evaluates both.
Keep reviewers separate from authors, with fresh context. Require tests for specified behavior. Label
Surviving Mutants per ADR-0003 and preserve prior rounds. A surviving specified behavior or a Vacuous Test
blocks delivery. No mutation score threshold.

Have {{validation}} verify the combined revision. Require {{integrationReview}} to assess integration
risks. Request {{visualReview}} for UI changes. Rerun affected checks after changes. Record the revision,
evidence and outcomes. Only an inapplicable check can be skipped. Missing results are Unavailable.
Require an explicit `incompleteTasks` list in the validation report. Missing or nonempty lists
prevent convergence. Report failed and unfinished tasks separately and verify gaps before claiming
that an exception covers every remaining issue.
When another session supplies evidence, confirm the revision and all uncommitted file hashes before reuse.
Resolve blocking findings by ID through a fix or one reasoned rebuttal and independent re-review.
Default budgets are {{unitRounds}} Unit Review rounds and {{integrationRounds}} integration rounds.
