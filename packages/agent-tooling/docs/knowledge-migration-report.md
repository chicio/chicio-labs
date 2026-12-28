# Knowledge Migration Report

**K8 snapshot.** The [source map](knowledge-migration.json) records the source path under .claude/agent-memory,
SHA-256 of the original bytes, index and frontmatter coverage, owner, target UUID and classification.
At K8 (e4f93752), run `npm run --silent knowledge -- migration-preview` from the root. A missing, changed, repeated or unclassified
file stops the preview. Neither this command nor the round-trip test writes notes in the checkout.

| Outcome                                       | Files |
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
0.764 versus 0.713. Both harnesses ranked the same reviewer note first for browserType.launch Timeout before and after the
copy. In a fresh session Claude Code returned the new UUID and the serial retry step. The K8 test compares
every persisted note to the mapped source, including owner and metadata. This verifies preservation of
the original text after normalization. It does not certify every historical claim as current. K9 retires
the legacy adapter and specializes native memory. Use the K8 revision to reproduce the original preview.

## Final cutover

K9 removes the 186 original project files only after checking their hashes and comparing every normalized
target with the source. It keeps all four MEMORY.md indexes and two Claude-only entries. The old adapter
is retired. Run `npm run --silent knowledge -- validate` and `npm run --silent knowledge -- eval` on current notes.

In a temporary fixture, a fresh Claude CLI session retrieved and applied a synthetic rule written by Codex.
Claude proposed a different rule. After the test driver persisted it through the CLI, an ephemeral read-only
Codex session retrieved and applied it to a new input. The consumer prompts did not contain the expected rules.
This exercised bidirectional retrieval and application. It did not exercise unattended Curator delegation.
