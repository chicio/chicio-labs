---
name: knowledge-maintenance
description: Inspect changed references, stale notes and potential duplicates in the Shared Knowledge Base.
---

From the repository root run `npm run --silent knowledge -- validate` and
`npm run --silent knowledge -- maintenance`. Report structural issues before editing.
Review flags against Git history, relevant ADRs and source code. Look for overlap using
/chicio-labs-knowledge:knowledge. A newer commit or an old note alone does not establish obsolescence.
For authorized edits batch supported changes for chicio-labs-knowledge:knowledge-curator when delegation is permitted.
Keep historical evidence. Report unverified items separately. Rerun validation and summarize touched IDs.
