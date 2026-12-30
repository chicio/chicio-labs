---
schemaVersion: 1
id: 01a2bd01-0e72-72a6-9121-5d0b85a9958f
title: prose-fix-inserted-beside-old-paragraph
summary: On a re-review of a prose/MDX finding, grep the file for the exact phrases round 1 quoted and count the section headings; a "replaced X with Y" fix can land as an insertion that leaves the old, wrong paragraph in place under a duplicate heading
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

Rule: never accept "replaced the paragraph" for an MDX or doc fix on the resolution note alone. Grep the file for the
phrases the original finding quoted, and count the headings (for example `grep -c '^## Requests from'`). A fix
written as a new section above the old one passes every gate: Prettier is clean, no test reads the body, and the diff
of the fix commit shows only `+` lines, so it reads as a complete rewrite.

**Why:** in traffic-measurement-fixes WU2 round 2, the cookie-policy fix for the Agent Fetch paragraph added a correct
new `## Requests from AI agents and tools` section and kept the old one right below it. The old one still said "the
Markdown version of a page" (a glossary _Avoid_ term) and listed fewer recorded fields, so the published page
contradicted itself. The implementer's note claimed the term had been replaced.

**How to apply:** at every round >= 2 that touches prose, read the whole file at HEAD (not only the fix commit's hunk),
and check that each quoted wrong phrase is gone. Related: [[privacy-copy-vs-real-storage-and-payload]],
[[deleted-ui-leaves-stale-mdx-instructions]], [[prior-round-findings-in-workflow-journal]].
