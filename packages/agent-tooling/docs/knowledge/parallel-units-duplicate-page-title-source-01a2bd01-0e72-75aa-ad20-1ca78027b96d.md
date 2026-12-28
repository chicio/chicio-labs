---
schemaVersion: 1
id: 01a2bd01-0e72-75aa-ad20-1ca78027b96d
title: parallel-units-duplicate-page-title-source
summary: when one Work Unit owns app/**/page.tsx metadata and another owns the components' JsonLd, each invents its own site-name/title source and the JSON-LD name drifts from the <title>; compare them per page from the built .next HTML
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

When a plan splits per-page SEO across two parallel Work Units (one owns `createMetadata` in `app/**/page.tsx`, the other
owns `<JsonLd>` in `components/content/**`), each unit writes its own copy of the same page's title and description.
Seen on the SEO audit PR (2026-12-05): WU2 added `siteMetadata.brand` ("brand" is a Host Identity _Avoid_ word) for its
`<title>`s, WU1 added `titleFor()` in `lib/seo/page-title.ts` with "Chicio Coding" hard-coded, and /blog/stats ended up
with `<title>` "Blog stats | Chicio Coding" against JSON-LD name "Blog statistics | Chicio Coding". Both Unit Reviews
had parked "name must match the title" for integration, and component tests pinned `@type`/`@id` but not `name`.

**Why:** neither unit can see the other's string, the plan rule ("name = the page's title") lives in prose, and no gate
compares the two outputs.

**How to apply:** at Integration Review, run a small node script over `apps/website/.next/server/app/**/*.html` (the
gate-runner's build, no server needed) printing `<title>`, `meta[name=description]` and each ld+json block's `name` /
`description` / `@id` / `url` per page, then diff them. Demand one source per page shared by both units. On the
re-review, check that `.next/BUILD_ID` is newer than the fix commit before trusting the HTML, and that the page and
component tests still assert literal strings: a test that calls the shared helper (`titleFor`) to build its expected
value is a self-oracle and cannot catch the drift again. Related:
[[hand-written-meta-copy-overclaims]], [[glossary-avoid-terms-in-new-identifiers]],
[[prior-round-findings-in-workflow-journal]].
