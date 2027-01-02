---
schemaVersion: 1
id: 01a2d3b8-a74e-7d1c-951e-ece4cac2210b
title: turbo-cache-shared-across-worktrees
summary: Turborepo shares its local cache between git worktrees, so a check in a fresh worktree can replay another worktree's log, absolute paths included; how to tell a replay from an execution and when to use --force
type: pitfall
status: active
topics:
  - turborepo
  - cache
  - worktree
appliesTo:
  - agent-tooling
origin:
  harness: claude-code
createdAt: 2027-01-02
lastVerifiedAt: 2027-01-02
relations:
  - type: related-to
    target: 01a2bd01-0e72-7bce-a527-ef1bc8756bed
  - type: related-to
    target: 01a2d3b8-a605-7e89-9be8-3998377cc3f3
sources:
  - type: file
    reference: turbo.json
  - type: file
    reference: packages/agent-tooling/agents/gate-runner/instructions.md
  - type: url
    reference: https://turborepo.com/docs/crafting-your-repository/caching
---

The root `turbo.json` sets no `cacheDir`, so every linked git worktree uses the main checkout's local Turborepo cache
(turbo prints `using shared worktree cache`). A new worktree does not start cold: its first `npm run lint` can be
entirely cached when another worktree already ran the same inputs.

A replayed log is the original text. It can name files under a different worktree's absolute path, which looks as if
the command ran in the wrong directory. It did not.

**Telling them apart:** each task prints `cache hit, replaying logs <hash>` or `cache miss, executing <hash>`, and the
summary ends with `Cached: N cached, M total`. Read those lines. The log body looks the same in both cases.

**What a hit proves:** the task passed before with the same hashed inputs. That is normally valid evidence, but it is
not a fresh execution, and the gate-runner must report it as cached. It proves nothing about a file the task reads but
Turborepo does not hash.

**How to apply:** when a fresh execution matters, pass the flag through npm, as in `npm run lint -- --force`. It also
reruns the dependency builds and overwrites the shared cache entries. Use a separate log file so the first log
survives. Restored build outputs are not rewritten either: Turborepo's documentation warns that an output containing
an absolute path can point to another checkout, and that setting `cacheDir` gives each worktree its own cache.

For a single invocation that already passes Turbo flags through npm, use
`TURBO_FORCE=true npm run test:run -- --continue=dependencies-successful` to force execution.
Inspect the task summary to verify zero cache hits. Keep this override local to the command.
