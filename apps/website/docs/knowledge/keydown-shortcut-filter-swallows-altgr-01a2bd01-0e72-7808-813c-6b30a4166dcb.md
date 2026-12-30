---
schemaVersion: 1
id: 01a2bd01-0e72-7808-813c-6b30a4166dcb
title: keydown-shortcut-filter-swallows-altgr
summary: "A keydown filter that treats `ctrlKey || metaKey` + a one-character key as a shortcut also drops every AltGr character on Windows (ctrlKey AND altKey are true there), e.g. @ # [ ] on Italian/German layouts"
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

When a key handler decides "printable character vs shortcut" with `key.length === 1 && !ctrlKey && !metaKey`, ask
about AltGr. On Windows, Chrome and Firefox report an AltGr keystroke as `ctrlKey: true, altKey: true` with the typed
character in `key` (`getModifierState("AltGraph")` is true). The filter then treats `@`, `#`, `[`, `]`, `{`, `}` on an
Italian or German layout as a shortcut, although the character is typed into the input. macOS Option only sets
`altKey`, and Linux AltGr sets no `ctrlKey`, so a review on a Mac never sees it.

**Why:** the matrix-sound WU2 Terminal key click (`apps/website/src/lib/sound/terminal-key-sound.ts`) went silent for
those characters while the plan said "a key click for every printable character". The impact was small (rare characters,
Windows only), so it was non-blocking. The same filter shape recurs in palettes, terminals and Trigger listeners.

**How to apply:** for any new "is this a typed character" predicate, check whether its unit test includes a
`ctrlKey + altKey` case. Direction to give: treat `ctrlKey && altKey` (or `getModifierState("AltGraph")`) as typing,
not as a shortcut. Usually non-blocking unless the plan's behaviour depends on those characters.

Related: [[reopen-cycle-resets-and-guarded-listener]].
