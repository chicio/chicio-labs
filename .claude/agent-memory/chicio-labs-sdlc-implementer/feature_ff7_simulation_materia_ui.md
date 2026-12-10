---
name: feature_ff7_simulation_materia_ui
description: WU4 of the FF7 Simulation: how materia-ui is wired (lazy host, portal, history entry, focus), library quirks found in jsdom, and the held-dependency Dependabot rule
metadata:
  type: project
---

The Simulation lives in `apps/website/src/components/content/videogames/simulation/load-simulation/` (entry control) with
`simulation-host/` (portal, inert app root, one history entry, Threshold in/out, fetch of `/videogames/simulation.json`)
and `simulation-host/simulation-screens/` (materia-ui screens, the only importer of `@bruceblay/materia-ui` and its CSS).
`LoadSimulation` lazy-loads the host with `next/dynamic` ssr:false, so the library and its stylesheet only load on activation.

**Why / how to apply:**
- materia-ui `Command` renders a roving-tabindex `role=listbox` of `div role=option` (no ul/li, so the design system's
  base.css bullet trap does not apply). Focus a screen by querying `[role="option"][tabindex="0"]` inside a keyed wrapper
  div whose callback ref is held in state. Item accessible name includes the `quantity` text.
- In jsdom the library's RadioGroup calls `el.getAnimations`, which jsdom lacks: stub `Element.prototype.getAnimations`.
- `SoundProvider enabled={...}` controlled; library animations are switched off by a `.simulation-motion-off *` rule with
  `!important` (the library only obeys the OS setting).
- History: push `null, "", location.href` once at mount (guard with a ref for Strict Mode); on Cancel/Quit give the entry
  back with `history.back()` and ignore that one popstate; "Open page" uses `router.replace(path)` in place of the entry
  (no back, no race with Next's popstate handling); browser Back inside = already popped, never back() again.
- Focus restore uses `flushSync(() => setOpen(false))` then focusing the entry button, because the app root is inert until
  the host unmounts.
- `dependabot-auto-merge.yml` has a `held` list (`@bruceblay/materia-ui`, `-css`) matched against the commit's
  `dependency-name:` lines (Dependabot quotes names starting with `@`) and the PR title (space-bounded, so `-css` does
  not shadow the base name).
- Tracking for the entry control and the sound toggle was NOT added: `types/configuration/tracking.ts` is outside WU4's files.
