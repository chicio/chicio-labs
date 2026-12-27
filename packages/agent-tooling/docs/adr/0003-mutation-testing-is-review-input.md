# Mutation testing is input to the review, not a check

The SDLC pipeline mutation-tests every Work Unit that changes non-test TypeScript in a workspace with Vitest
(StrykerJS, on the changed lines only), but there is no mutation-score threshold and the result is not one of the Unit
Checks or the Full Checks. The implementer runs it before handing off and labels every Surviving Mutant killed (by a new
test), equivalent or accepted, each with a reason; the code-reviewer rules on the labels, and a Surviving Mutant left on
behaviour the Approved Plan specifies is blocking, like any Vacuous Test. A threshold looks like the natural sibling of
the coverage floors, and stopping it is why this ADR exists: Equivalent Mutants make any score noisy, and an agent
chasing a number writes assertions that kill mutants without testing behaviour (pinned log strings, internal call
counts), which is the Vacuous Test the review is there to catch, now rewarded.

## Consequences

- **It is cheap because it is narrow, except for code that runs when a file loads.** Measured on 2026-12-07 at
  concurrency 4: 5 to 35 seconds per changed file, on the Website's `lib/` and components and on the design system
  alike. A static mutant (module-level code: a page's `metadata`, a configuration object) or any mutant of a file no
  test loads reruns the workspace's whole suite instead: on the Website that is about 2 minutes per four such mutants
  after a dry run of about 85 seconds (measured 2026-12-08), so the Website's timeout is raised for them to finish.
  Mutating whole files or workspaces would make every Unit Review rule on old tests the Work Unit never wrote; a
  whole-workspace run happens only as a deliberate audit, through the same npm script.
- **A timeout is a Surviving Mutant.** Stryker counts a mutant whose run times out as detected, which is right for a
  mutant that makes the code loop forever and wrong for one that merely reran a slow suite: before the Website's
  timeout was raised, every static mutant there timed out and the run read as clean. The runner lists it with a
  ` (timeout)` suffix and the implementer labels it like any other, so a slow machine costs a label, never a hidden
  survivor.
- **The reviewer keeps its own mutants.** Stryker's mutators are syntactic and stay inside one file. Swapping two
  components, reverting a call-site literal in another file, or a fixture that encodes the same wrong belief as the
  code are still found by hand.
- **Class strings are ignored, other strings are not.** An ignorer plugin skips mutants inside JSX `className` values
  (the repository has no class-merging helper), whose survivors are noise, while visible text, `aria-label`s and config
  values such as a model id stay mutated: such a config key once sat at 100% coverage with no test asserting it.
- **No TypeScript checker.** Stryker's checker resolves the root TypeScript 6
  ([ADR-0003](../../../../docs/adr/0003-typescript-6-7-split.md)) and works, but on the trial file it found the same
  survivors in three times the wall time.
- **Nothing runs in GitHub's `ci.yml`.** Pull requests outside the pipeline (Dependabot, hand-written changes) are not
  mutation-tested: a report-only job would go unread, and a failing one would be the threshold this ADR rejects.
- **Results live in the pull request, not the repository.** Each Work Unit's Surviving Mutants and their labels go in
  the PR description. No report or incremental file is committed (parallel Work Units would conflict on it, and changed
  lines rarely hit its cache), and no `Stryker disable` comment is written: it outlives the line it justifies, and a
  changed line is exactly when its mutants deserve a new verdict.

## Considered Options

- **A mutation-score threshold in the Unit Checks or the Full Checks**, ratcheted like coverage: rejected, see above.
- **The reviewer runs Stryker itself**: a Unit Review has two rounds by default, so a Surviving Mutant first found at
  review spends one of them, and a second stops the Work Unit.
- **A combined run in the Integration stage**: each Wave branches from the merged feature branch, so a later Work
  Unit's run already exercises the earlier ones' tests. Worth adding only if seams keep slipping through.
