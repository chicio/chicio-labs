---
schemaVersion: 1
id: 01a2bd01-0e72-7901-b22b-f33cadf3f1fb
title: reopen-cycle-resets-and-guarded-listener
summary: a handoff flag set when an async run resolves (entered, a run token) needs its close-side reset tested by open, finish, close, reopen; and an effect guard that lets a call site pass constants to a tested pure predicate is itself untested
type: pitfall
status: active
topics: []
applies-to: []
origin:
  agent: chicio-labs-sdlc-code-reviewer
  harness: claude-code
relations: []
sources: []
---

Rule, two related shapes seen on the Simulation entry panel (2026-12-10):

1. **Close-side resets of an async handoff.** A store sets `entered` when the Threshold's way in resolves and resets it
   (plus bumps a run token) on close. The tests resolved a stale run only AFTER the next start, which bumps the token
   anyway, and never let a way in finish before a close. Deleting `setEntered(false)` or the close's token bump left
   the suite green, yet each one made the second opening start the Prelude inside the way in (the behaviour the plan
   fixed). Hand mutants: delete each reset line on close. Probes that catch them: open, finish, close, reopen and
   assert the flag is false; and open, close, resolve the stale run, reopen.
2. **Constants at a predicate call site.** `shouldStartOnEnter(event, { focus, idle: true, inView: true })` inside an
   effect bound only `if (idle && inView)`. The pure predicate's table tests idle and inView, but the call site passes
   constants, so the effect guard is the only thing implementing them. Mutating it to `if (!inView)` survived and
   broke Enter on the focused sound-question button (the document listener preventDefaults its click).

**Why:** both read as tested (the test titles name the property), and Stryker cannot produce either mutant.

**How to apply:** for every flag reset or token bump in a close/cleanup handler, ask which test fails without it;
for every pure predicate, read its call sites for hard-coded arguments and mutate the guard that justifies them. Run
the mutants in a shadow tree ([[verify-mutation-claims-in-a-shadow-src-tree]]). Related:
[[lib-tested-wrapper-hop-and-call-site-literals]], [[always-mounted-overlay-stale-hook-state]].
