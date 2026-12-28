---
schemaVersion: 1
id: 01a2bd01-0e72-763a-8623-3bdbe59170e4
title: privacy-copy-vs-real-storage-and-payload
summary: "Cookie-policy or privacy copy naming a storage key or listing recorded fields: check the key against the storage helper's `fabrizioduroni_` prefix, inventory all browser storage, and diff the field list against the real payload"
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

Rule: verify every factual claim in privacy copy against code, not against the plan's wording.

- Storage keys: `apps/website/src/lib/local-storage/local-storage.ts`, `lib/session-storage/session-storage.ts` and
  the design system's `state/motion` and `state/matrix-rain` all prepend a `fabrizioduroni_` prefix, so the logical key
  in `consents.ts` (`cookieConsent`) is NOT what a reader sees in devtools. Any "delete the X entry" instruction must
  name the prefixed key.
- Inventory: grep `writeLocalStorage`, `writeSessionStorage`, `createStorageQueue` in the Website and `localStorage` in
  `packages/matrix-design-system/src/state`. A section headed "What is saved in your browser" that lists one item
  reads as the complete inventory, and the site writes several more (preferences, easter eggs found, PWA install
  answer, offline contact queue).
- Recorded fields: diff any "for each one it keeps A, B and C" against the payload actually built (for example the
  Measurement Protocol params), and name the third party that receives it.

**Why:** in traffic-measurement-fixes WU2 the plan said "localStorage under `cookieConsent`". The implementer copied
that, and the policy's reset instruction named a key that does not exist. The Agent Fetch paragraph also left out the
raw user agent and Google Analytics as the recipient. No gate reads MDX prose for truth.

Related: [[narrowing-a-doc-claim-drops-a-manifest]], [[fact-sheet-drift-intent-and-authorship]].
