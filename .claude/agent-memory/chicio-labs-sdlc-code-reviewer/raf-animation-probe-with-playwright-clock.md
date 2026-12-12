---
name: raf-animation-probe-with-playwright-clock
description: to see a rAF/WebGL animation (the Simulation Threshold swirl) frame by frame, step it with Playwright's page.clock (install, pauseAt, runFor) and screenshot each step; recordVideo and back-to-back screenshots under SwiftShader drop frames and fake a black, broken animation
metadata:
  type: feedback
---

When a review needs to watch a requestAnimationFrame-driven animation live (the Threshold's WebGL2 swirl, a canvas
rain, any time-sampled timeline), drive it with Playwright's fake clock, not wall time:

- `await page.clock.install()` before `goto` (it fakes Date, timers, `performance.now` and `requestAnimationFrame`).
- Get to the moment just before the trigger in real time, then `await page.clock.pauseAt(Date.now() + 2000)`.
- Trigger (click / key), then loop: `waitForTimeout(150)`, `page.clock.runFor(100)`, `waitForTimeout(150)`,
  `page.screenshot(...)`. Tile the shots with `ffmpeg -pattern_type glob -i 'x-*.png' -vf "scale=320:-1,tile=6x4"`.
- Launch Chromium with `--use-angle=swiftshader --enable-unsafe-swiftshader` so headless has WebGL2.

**Why:** on the readable-Simulation Integration Review (2026-12-10) a `recordVideo` of the out-Threshold showed ~2 s of
black with the collapsed stage line, as if the swirl never ran. It was the screencast stalling under SwiftShader load
(the in-direction happened to record). Clock-stepped screenshots showed the out swirl unwinding correctly. Real-time
`page.screenshot` loops are also too slow (~400 ms each at 1280x720) to land inside an 800 ms phase.

**How to apply:** never report an animation as broken from a video or a real-time screenshot loop alone; re-run it
clock-stepped first. Serve the existing `.next` with `npx next start -p <free port>` from `apps/website` (never :3000,
see [[e2e-reuse-existing-server-stale-app]]), import `@playwright/test` through `createRequire` pointed at the worktree's
`apps/website/package.json`, keep the script in the scratchpad, and kill the server you started.
