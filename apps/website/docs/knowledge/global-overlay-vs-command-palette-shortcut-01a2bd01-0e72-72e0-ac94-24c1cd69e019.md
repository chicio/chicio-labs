---
schemaVersion: 1
id: 01a2bd01-0e72-72e0-ac94-24c1cd69e019
title: global-overlay-vs-command-palette-shortcut
summary: full-screen overlays that portal outside the app root (Terminal, Simulation) leave LayoutAdditionalContent live — the Cmd+K capture listener opens an invisible palette under them and Escape is handled twice; pre-existing, so non-blocking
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

Rule: when a diff adds a full-screen overlay that follows the Terminal's pattern (portal to `document.body`, app root
made `inert`/`aria-hidden` via `getAppRootElement`), remember what that pattern does NOT cover. Everything in
`LayoutAdditionalContent` is a sibling of `AppRootBoundary`, so it stays live:

- The command palette's Cmd/Ctrl+K listener is a window capture-phase listener. It opens the palette at `z-50`; an
  overlay at `z-50` later in the DOM (Terminal) or at `z-60` (the Simulation) paints over it. Focus moves into an
  invisible input, and Enter can run an invisible item (navigate away under the overlay).
- Escape is then handled twice: the palette's capture listener closes it, and the overlay's own window listener also
  fires (the Simulation cancels a screen, or leaves from its Main menu).
- The cookie consent and install banners stay Tab-reachable under the overlay (no focus trap).

**Why:** raised in two Unit Reviews of the Final Fantasy VII Simulation (December 2026) and confirmed at Integration:
the Terminal has had the same behaviour since it shipped, and the Approved Plan prescribed the Terminal's mechanism.

**How to apply:** report it as non-blocking, needing Fabrizio's decision (close the palette while an overlay is open,
or have overlays swallow Cmd+K), unless the plan explicitly promises a focus trap. Do not re-derive it each round;
check whether the plan changed. Related: [[dynamic-ssr-false-event-drain-latch]],
[[always-mounted-overlay-stale-hook-state]].
