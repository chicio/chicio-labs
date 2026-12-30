---
schemaVersion: 1
id: 01a2bd01-0e72-74ce-90c5-eacdba7e452e
title: ui-sdk-listbox-roving-stop-equivalent-mutants
summary: materia-ui Command = @ui-sdk Listbox; a non-empty, enabled list always has exactly one [role=option][tabindex="0"], so `?.` guards on that query (and on callback-ref elements) survive as Equivalent Mutants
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

materia-ui's `Command` wraps `@ui-sdk/react/listbox`. Its roving tab stop comes from `isStop()` in
`node_modules/@ui-sdk/core/dist/components/listbox/listbox-root-parts.js`: `state.stop` if set, else the selected item,
else the first enabled item claims it. So `el.querySelector('[role="option"][tabindex="0"]')` returns null ONLY when the
list is empty (or all disabled).

**Why:** Simulation stores hand focus between lists with `x?.querySelector(cursorTarget)?.focus()`. Stryker reports the
OptionalChaining mutants as survivors; ruling them needs this fact. Verified on the readable-Simulation Unit Review
(2026-12-10) by re-running the store's lines: the empty-list guard was killed by a "no Console" test, the guards on a
fixed five-command list and on callback-ref state set before any user event survived, correctly labelled equivalent.

**How to apply:** accept "equivalent" on the second `?.` only when the queried list can never be empty; demand a test
(empty data) when it can. A `?.` on an element held by a callback ref (`useState` setter as `ref`) is equivalent when
the handler can only fire from a user event on the mounted tree. Also: the Listbox does not fire `onValueChange` when
the already-selected item is activated again, hence `value={null}` on menus whose commands must repeat.

Related: [[gl-default-state-setter-equivalent-mutant]], [[stryker-mutate-glob-and-related-traps]]
