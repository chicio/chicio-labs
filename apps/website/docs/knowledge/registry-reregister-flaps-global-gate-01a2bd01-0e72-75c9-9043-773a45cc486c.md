---
schemaVersion: 1
id: 01a2bd01-0e72-75c9-9043-773a45cc486c
title: registry-reregister-flaps-global-gate
summary: a hook that registers in a module-level registry with settings in its effect deps releases then re-registers on every change; a singleton gated on "any registered" stops and restarts in between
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

Pattern: `useEffect(() => { if (!active) return; return register(() => read(a, b)); }, [active, a, b])` beside a
singleton (a player, a poller) that listens to the registry and runs only while `isAnyRegistered()`. On any change of
`a` or `b`, React runs the old cleanup before the new effect (and across components every cleanup comes before every
setup in a commit), so the registry is empty for a moment. The listener fires on the release and tears its session down,
then starts a fresh one on the new registration. Seen on the Rain Sound (2026-12-11): each rain-settings change faded
the bus and left a silence of up to the 0.6 s lookahead, and a slider drag stayed silent until the drag ended.

**Why:** unit tests assert "reports new settings as they change" by reading the registry after the rerender, where
everything looks right. Nothing asserts that the session survived.

**How to apply:** when a reader closure is designed to read live values ("a resize needs no report"), check whether the
effect's deps still include those values. Direction: key the registration on the on/off condition only and read the
values through a ref, or have the singleton defer its stop by a tick. Related:
[[always-mounted-overlay-stale-hook-state]], [[effect-cleanup-mutant-equivalence]].
