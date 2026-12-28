---
schemaVersion: 1
id: 01a2bd01-0e72-7ae8-b67c-eeef84d77b51
title: lib-tested-wrapper-hop-and-call-site-literals
summary: When a fix is split into a tested lib factory plus a thin wrapper component plus call-site literal props (JsonLd → createStructuredData, type="Blog"), the wrapper's forwarding of new props and the call-site literals carry the fix untested; mutate them against the full suite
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

Rule: a diff that adds new optional props to a lib factory (`createStructuredData({ authors, updated })`) and threads
them through a thin wrapper component (`features/seo/jsond-ld/jsond-ld.tsx`) usually ships a thorough lib test and no
test of the wrapper. Deleting the wrapper's `authors,` / `updated,` forwarding line is type-safe (the props are
optional) and passes every test. Same for a bug whose cause was a call-site literal (seven listings passing
`type="Blog"` and colliding on `@id /#blog`): the lib's id mapping is tested, but reverting any call site to the old
literal passes the whole suite.

**Why:** the lib test proves the function, not that the page reaches it. The headline behaviour of such a plan
(guest Authors credited on a Post, no two pages sharing an `@id`) lives in the hops the lib test cannot see.

**How to apply:** for every new prop on the factory, mutate the wrapper's forwarding line; for every call-site literal
that *is* the fix, mutate it back, and run the FULL suite in a shadow tree
([[verify-mutation-claims-in-a-shadow-src-tree]]). Diff the `FAIL` list against a baseline (the shadow lacks
`src/content`, so ~60 tests fail at baseline). An identical list means the mutant survived. Demand tests only where they
are cheap: the wrapper (plain sync component) and call sites whose components already have a render test, or are sync
FCs. Async server components with MDX imports (DSA Topic, Manga, Game, Post) are a non-blocking gap. Related:
[[config-object-mutation-not-branch-coverage]], [[deleted-prop-and-collapsing-enum-tests]].
