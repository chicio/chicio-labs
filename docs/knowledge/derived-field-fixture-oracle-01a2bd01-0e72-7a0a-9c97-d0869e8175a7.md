---
schemaVersion: 1
id: 01a2bd01-0e72-7a0a-9c97-d0869e8175a7
title: derived-field-fixture-oracle
summary: consumer tests that mock a derived field (Tag slug, URL, slug text) must build the fixture with the real builder AND assert a literal; hand-written fixtures hid the /blog/tag/x/ trailing-slash bug for years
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

When a consumer (sitemap, llms.txt, chips, JSON-LD) reads a field another lib function derives (`tag.slug` from
`generateTagSlug`, `tagSlugText`, an author slug), check both halves of its test:

- the fixture must be produced by the **real builder** (`slug: generateTagSlug("swift")`), not hand-typed
  (`slug: "/blog/tag/swift"`). A hand-typed fixture encodes what the author believed the builder returns, so the
  consumer test stays green while the builder ships `/blog/tag/swift/`. That is exactly how the Tag trailing-slash
  bug survived sitemap.test.ts and llms.txt/route.test.ts until the 2026-12 traffic fixes.
- the expectation must be a **literal** (`"https://…/blog/tag/react-native"`), not the builder called again. Builder
  in fixture plus builder in expectation is a self-oracle that passes for any builder output.

**Why:** derived-field bugs are invisible to unit tests of the builder alone when the builder's own test encodes the
same wrong belief ("always ends with a trailing slash" was an asserted feature).

**How to apply:** for any diff that changes a slug/URL builder, grep the consumers' tests for hand-written copies of
its output (`grep -rn '"/blog/tag/' src --include=*.test.*`) and demand real-builder fixtures with literal
expectations. Related: [[content-conversion-self-oracle-tests]], [[lib-tested-wrapper-hop-and-call-site-literals]].
