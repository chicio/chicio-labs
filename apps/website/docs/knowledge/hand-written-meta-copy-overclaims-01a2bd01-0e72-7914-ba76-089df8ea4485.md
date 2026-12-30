---
schemaVersion: 1
id: 01a2bd01-0e72-7914-ba76-089df8ea4485
title: hand-written-meta-copy-overclaims
summary: per-page meta descriptions hand-written in app/**/page.tsx borrow a Section-wide feature (DSA "visualizers") for a page that lacks it, while the page's own MDX frontmatter already holds an accurate description
type: pitfall
status: active
topics:
  - mdx
applies-to: []
origin:
  agent: chicio-labs-sdlc-code-reviewer
  harness: claude-code
relations: []
sources: []
---

When a diff gives listing / Standalone Pages their own `createMetadata` description, check every claim in each new
string against what that page actually renders, and check whether the page is MDX-backed (`src/content/<slug>/content.mdx`
plus a `createSection` in `lib/content/**`) with a frontmatter `description` it could read instead.

Seen: the DSA exercises page got "practice problems for every topic, with solutions and visualizers", but the 288
exercise MDX files import zero visualizer components (they live only in the topic pages). The page already loads
`dsaExercisesList`, whose frontmatter description was accurate. The tests only checked "differs from the site
description" and "<= 160 chars", so nothing could catch the false claim.

**Why:** the implementer writes SEO copy from the Section's pitch (the llms.txt sentence "course ... with interactive
visualizers" is true of the course), then narrows it to a sub-page where it is no longer true. Meta descriptions ship
to search snippets, and Fabrizio treats invented facts in public copy as a defect.

**How to apply:** for each new description, grep the page's content for the feature it names (`grep -l Visualizer`
over its MDX). A false claim is blocking; give the cheap direction "read the page's own frontmatter description, as
videogames/about-me do, or drop the claim". A merely loose claim (an authors grid "with the Posts each has published"
that only shows a count) is non-blocking. Related: [[fact-sheet-drift-intent-and-authorship]],
[[corrected-copy-has-hand-wired-siblings]].
