---
schemaVersion: 1
id: 01a2bd01-0e72-73bb-8e3f-ee983e63bfe4
title: dynamic-ssr-false-event-drain-latch
summary: Features mounted via dynamic(ssr:false) in LayoutAdditionalContent cannot receive window events fired before their chunk mounts — any window-event trigger needs a pending-flag drain latch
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

Everything in `apps/website/src/components/features/layout-additional-content/layout-additional-content.tsx` is mounted
with `dynamic(..., { ssr: false })` (site command palette, Terminal, `EasterEggOverlay`, `EasterEggTriggers`,
lightbox, PWA banner...; verified 2026-09-27). Those chunks mount some time AFTER hydration. A `window.dispatchEvent(...)` trigger fired before
the chunk mounts is lost silently — there is no listener yet.

**Why:** this produced a real swallowed-interaction bug in the spoon Easter Egg: the Chat submit handler
consumed the user's message on a phrase match whether or not the egg was listening, so a cold-load
submission vanished with no visible effect.

**How to apply:** when reviewing a Trigger that reaches one of these lazily-mounted features via a window
event, ask whether the producer can fire before the consumer mounts. If yes, the event alone is
insufficient — it needs a module-level pending latch (set by the producer, drained once per mount by the
consumer behind a `useRef` guard so an effect keyed on state cannot re-drain). Two invariants to check on
such a latch: the drain must be clear-on-read, and the event handler must clear the flag *unconditionally*
before the guarded activation, otherwise a Trigger arriving while the feature is mid-animation leaves the
flag set and replays on a later mount. The unconditional-clear ordering is only safe because
`dispatchEvent` is synchronous — flag any change that defers the dispatch.

The latch is in-memory by design; it deliberately does not survive a reload (persisting it would replay a
surprise animation on an unrelated later page load).

**Known unlatched producer (verified 2026-12-05):** the palette's "open terminal" option calls
`openTerminalOverlay()` (`apps/website/src/lib/terminal/terminal-events.ts`), a bare `dispatchEvent` with no latch,
and the Terminal chunk can mount after the palette's. Under e2e load the click is lost and the palette just closes.
`e2e/terminal.spec.ts`'s `openTerminalOverlay` helper now retries the whole open inside `toPass`, which keeps the
suite green but hides the user-facing race. If a diff touches the terminal or that helper, grep terminal-events.ts
for a pending flag before accepting another retry as the fix.
