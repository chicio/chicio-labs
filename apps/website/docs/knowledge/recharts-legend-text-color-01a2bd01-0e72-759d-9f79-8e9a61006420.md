---
schemaVersion: 1
id: 01a2bd01-0e72-759d-9f79-8e9a61006420
title: recharts-legend-text-color
summary: recharts Legend text color must be set via labelStyle (or a per-item formatter), never wrapperStyle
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

When reviewing a chart that themes its recharts `<Legend>` text color, the correct prop is
`labelStyle={{ color }}` (or a per-item `formatter` returning a styled span) — NOT `wrapperStyle={{ color }}`.

**Why:** In recharts 3.x `DefaultLegendContent` renders each item text as
`<span className="recharts-legend-item-text" style={finalLabelStyle}>` where
`finalLabelStyle.color = labelStyle.color || entry.color`. So an explicit per-series `entry.color`
(the series stroke/fill) is applied inline to each label span and overrides any inherited color from
`wrapperStyle`'s outer div. `labelStyle.color`, when set, wins over `entry.color`. `<Legend>` forwards
`labelStyle` through `LegendContent` to `DefaultLegendContent`, so `<Legend labelStyle={{ color }} />`
does reach the text spans.

**How to apply:** If a diff themes legend text via `wrapperStyle`, the text will still render in the
series color, not the theme color — flag it. `labelStyle` is the correct approach and is verified working.
Related: chart-theme lives in `apps/website/src/types/configuration/chart-theme.ts`; the design system
(`packages/matrix-design-system`) cannot import it at all, since the extracted package has no access to the Website.
