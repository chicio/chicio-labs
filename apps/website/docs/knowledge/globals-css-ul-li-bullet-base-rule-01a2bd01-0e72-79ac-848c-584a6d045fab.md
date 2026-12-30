---
schemaVersion: 1
id: 01a2bd01-0e72-79ac-848c-584a6d045fab
title: globals-css-ul-li-bullet-base-rule
summary: New <ul>/<li> (m-4, pl-4, green ▸) AND new <p>/<h*>/<a>/<time> markup inherit the design system's unscoped base.css @layer base rules — preflight does NOT save you, and a <p> inside a third-party-themed surface (materia-ui Simulation) drops to 16px Matrix text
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

`packages/matrix-design-system/src/styles/base.css` `@layer base` contains **unscoped** element rules that override
Tailwind v4 preflight AND inheritance (they set the property on the element itself):

```css
ul     { @apply list-none text-primary-text text-base leading-normal p-0 m-4; }
ul li  { @apply relative pl-4 mb-2; }
ul li::before { @apply content-['▸'] absolute left-0 text-primary font-bold; }
p      { @apply text-primary-text text-left text-base leading-normal; }   /* also h1-h6, a, time, blockquote, th/td */
```

So **every** `<ul>`/`<li>` anywhere in the app gets 1rem margin on the list, 1rem left padding +
0.5rem bottom margin per item, and a **visible matrix-green ▸ triangle** before every `<li>`.
There is no global escape hatch — the codebase opts out case by case
(`form-error-summary.tsx` uses `<li className="before:content-none">`; `apps/website/src/app/css/globals.css` has a
`ul.recharts-default-legend li.recharts-legend-item::before { content: unset !important }` block).
`<ol>`/`<ol> <li>` are NOT affected (the selectors are `ul` / `ul li`).

**The `<p>` variant (2026-12-10, materia-ui Simulation):** text that used to sit directly in a materia-ui `Window`
(inheriting `--mako-font-size` ≈ 29px at 1440x900 and `--mako-ink`) was wrapped in `<p>` and dropped to 16px
`#e8ffe8`, half the size of every other FF7 string, on a real empty Console. jsdom never sees it. Any surface themed by
something other than the Matrix theme (materia-ui, a third-party widget) is where a bare `<p>`/`<a>`/`<h*>` bites.

**Why:** an implementer converted a `<div>`-based dropdown panel to semantic `<ul>/<li>` and argued
"Tailwind v4 preflight already strips list-style/margin/padding". That is true of preflight but
false for this repo, because the base layer re-adds them afterwards. Result: green bullets next to
every nav item, +64px of indentation, +100px of panel height, and a nav link pushed under the fixed
cookie-consent banner where it became unclickable. **No mechanical gate catches this** — lint,
typecheck, vitest/jsdom (no CSS) and Playwright role queries were all green.

**How to apply:** whenever a diff introduces `<ul>`/`<li>`/`<p>`/`<a>`/`<h*>` markup (or `list-none` reasoning appears
in a rationale), do not accept the preflight argument. Verify in a real browser. Port-free probe that works in a Unit
Review: copy an existing `.next/static/chunks/*.css` holding the compiled base layer (grep `}p{text-align:left`), the
third-party stylesheet (`node_modules/@bruceblay/materia-ui/dist/mako.css`) and the diff's own CSS into the scratchpad,
hand-write the component's DOM in an HTML file, open it on file:// with headless Playwright and read
`getComputedStyle` (font-size, color, margin, `::before` content) beside a sibling element's. Require explicit resets
or no wrapper element, and confirm parity against `origin/main`. A `<span>`/`<div>` swap is a valid fix (the compiled
site CSS has no selector naming `span` or `div`; grep `[^{}]*span[^{}]*\{` in the chunk to re-confirm). On re-review,
keep the round-1 probe directory and re-run it with only the element swapped: same CSS, one variable.
Related: [[e2e-selector-must-be-feature-unique]], [[slot-wrapper-layout-ab-probe]].

Second-order effect: `list-style: none` on a `<ul>` makes **WebKit/VoiceOver drop the `list` /
`listitem` roles**. If the semantics of the list are the point of the change (or if e2e/unit
locators use `getByRole("list", { name })`), require an explicit `role="list"` on each `<ul>`.
Chromium computes the role anyway, so Playwright will never catch the Safari gap.
