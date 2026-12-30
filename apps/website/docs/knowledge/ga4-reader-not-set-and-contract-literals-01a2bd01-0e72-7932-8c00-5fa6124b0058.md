---
schemaVersion: 1
id: 01a2bd01-0e72-7932-8c00-5fa6124b0058
title: ga4-reader-not-set-and-contract-literals
summary: GA4 Data API readers (lib/blog-stats) — unset dims arrive as "(not set)" not ""; readers re-type `customEvent:<param>` instead of the sender contract; check filter semantics (NOT keeps "(not set)") against the Analytics Archive
type: pitfall
status: active
topics:
  - ga4
applies-to: []
origin:
  agent: chicio-labs-sdlc-code-reviewer
  harness: claude-code
relations: []
sources: []
---

Three checks for any diff that reads GA4 through `@google-analytics/data` `runReport` (today `apps/website/src/lib/blog-stats/`):

1. **Unset values are the string `"(not set)"`.** GA4 reports an event-scoped custom dimension the event did not
   carry (sent before the dimension was registered in GA Admin, which is never retroactive) as `"(not set)"`, and the
   same for continent/browser/OS on Measurement Protocol hits. A fallback written `dimensionValue(row, i) || "Other"`
   never fires on real data, and a test named "falls back for an unset X" whose fixture uses `""` is green but
   vacuous. Look for the tell: the same test file using `"(not set)"` for one dimension and `""` for another.
2. **Reader-side literals duplicating a sender contract.** When the plan names a shared contract module (e.g.
   `types/configuration/agent-fetch.ts` with `agentFetchParams`) that the sender spreads into its payload, the
   reader tends to import the event name but hand-type `"customEvent:agent_family"`. A rename then silently empties
   the report (the fail-soft try/catch hides the chart) while every test, which repeats the same literal, stays green.
   Grep the reader for each contract value as a string literal. When the fix makes the test derive the same name
   from the contract, a contract rename no longer breaks any test (production follows it, so that is fine); what the
   test must still catch is a reader that drops the contract again. Check that some count assertion keyed on the
   derived name would move (the agent-stats one: `familyCalls` length 3 falls to 1 if the reader re-types a literal).
3. **Filter semantics can be checked against the Analytics Archive, so don't leave them as "unverified".** Mocked
   `runReport` tests cannot show how GA4 evaluates a filter. `apps/website/docs/analytics/YYYY-MM.json` holds real
   answers: its `breakdowns.*.people` reports use `notExpression` over `contentType = markdown OR eventName =
   agent_fetch`, and they return the people users, whose events all carry contentType `"(not set)"` (2026-11:
   totals 2871 minus agents 2578 gives about 294 people). So a `notExpression` on `contentType` keeps the "(not set)"
   rows. Settle an implementer's "assumes NOT keeps (not set)" uncertainty this way instead of guessing.

**Why:** 1 and 2 surfaced in the first agent-stats Unit Review (2026-12), 3 in the Anonymous Page Views review; none is visible to lint, typecheck, knip or
the mocked-runReport tests, and fail-soft reports turn either bug into a quietly missing chart.

**How to apply:** grep the diff for `|| ` after `dimensionValue(` and for `customEvent:`; demand `"(not set)"`
fixtures and contract-derived dimension names. Also check the page copy that claims agents are included still holds
in the `agents === null` failure branch. Related: [[derived-field-fixture-oracle]], [[waituntil-promise-must-cover-the-send]].
