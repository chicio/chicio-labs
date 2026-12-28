# Knowledge Migration Report

**Preview only.** The [source map](knowledge-migration.json) records the source path under .claude/agent-memory,
SHA-256 of the original bytes, index and frontmatter coverage, proposed owner, target UUID and classification.
Run `npm run --silent knowledge -- migration-preview` from the root. A missing, changed, repeated or unclassified
file stops the preview. Neither this command nor the round-trip test writes notes in the checkout.

| Proposed outcome                              | Files |
| --------------------------------------------- | ----: |
| Active                                        |   170 |
| Stale pending review                          |     6 |
| Archived historical editorial catalogs        |     9 |
| Duplicate redirected to canonical             |     1 |
| Native Claude journal and Term Check feedback |     2 |
| Total                                         |   188 |

The original four indexes reference 186 distinct files. Two reviewer notes are absent. One implementer
note lacks frontmatter. Preserve original bodies apart from local path normalization. Archive annual Writer
catalogs because they include editorial observations that cannot be derived from filenames alone.
Treat the two search-listbox reports as one result and retain both pieces of evidence.

On the same 18 queries the preview found 15 targets in the first five results versus 14 before, with MRR@5
0.764 versus 0.713. This comparison checks retrieval on proposed notes, not semantic fidelity or actual
agent adoption. Review the classification, verify both harnesses on the legacy corpus and recheck source hashes
before materializing the notes. Do not remove native copies until migrated retrieval has been exercised.
