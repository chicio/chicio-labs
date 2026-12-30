---
schemaVersion: 1
id: 01a2bd01-0e72-7c6d-8a21-2a720e85f818
title: chromium-activation-across-full-loads
summary: measured in Playwright Chromium (headless shell AND full build) and WebKit - which full page loads carry user activation and let a new AudioContext run, so "start on arrival" code paths can be judged reachable or not; port-free probe recipe
type: pitfall
status: active
topics:
  - playwright
  - audio
applies-to: []
origin:
  agent: chicio-labs-sdlc-code-reviewer
  harness: claude-code
relations: []
sources: []
---

Measured 2026-12-12 with a port-free probe (`context.route("https://probe.test/**")` serving tiny HTML pages, reads
through a raw CDP `Runtime.evaluate`, never `page.evaluate`):

| after a click on page A, then...        | Chromium `hasBeenActive` at load | Chromium new context | WebKit |
|-----------------------------------------|----------------------------------|----------------------|--------|
| a clicked plain `<a>` (renderer nav)    | **true**                         | running              | false, suspended |
| `page.goto` / `page.reload` (browser nav) | false                          | suspended            | false, suspended |
| `location.href = …` via raw CDP, even 6 s after the click (transient activation long expired) | **true** | running | not measured |

Re-measured at the Integration Review on a `next start` of the real build (init script recording
`hasBeenActive` at document start and inside the `AudioContext` constructor): every renderer-initiated same-origin
navigation after a click carries sticky activation into the new document, not only a clicked anchor.

So a code path gated on "`hasBeenActive` false AND the context runs" is unreachable in every Playwright browser: a
same-site link already passes the old `hasBeenActive` gate, and goto/reload stay suspended. In real Chrome it is
reachable only through things headless lacks (Media Engagement Index, a site set to Sound: Allow). An early context on a
goto/reload in Chromium logs "The AudioContext was not allowed to start". WebKit resumes a context made before the
gesture when a capture-phase `click` listener calls `resume()` (its earlier pending `resume()` then resolves).

**Why:** the matrix sound follow-up 6 plan (D7, "start on arrival") assumed Chromium runs a context after a click then a
full load with `hasBeenActive` false; the implementer could not make the plan's goto e2e pass and reported it. The probe
settled who was right in two minutes.

**How to apply:** when a diff or plan relies on autoplay/activation surviving a navigation, do not trust either side's
prose: rerun the probe (Chromium default, `channel: "chromium"`, and WebKit with `page.evaluate` reads since it has no
CDP). An e2e that asserts "no sound after goto" pins browser policy, not product behaviour: it turns red when the browser
gets more permissive. Related: [[pre-click-e2e-assertion-after-locator-check]], [[audio-hook-review-checks]],
[[gesture-wait-latch-second-start-path]].
