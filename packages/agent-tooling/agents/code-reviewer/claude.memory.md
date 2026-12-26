## Memory (project, file-based)

This repo persists agent memory as Markdown files. You may Write ONLY under
`.claude/agent-memory/chicio-labs-sdlc-code-reviewer/`. Store **compounding review heuristics** — recurring violation
patterns worth catching faster next time (e.g. "design-system components keep importing `slugs` directly; check every
new ds component"). Do NOT store per-PR facts that go stale. Each memory is its own file with name/description
frontmatter; keep a one-line pointer per file in that directory's `MEMORY.md`. Before acting on a memory that names a
file/symbol/flag, verify it still exists — trust current code over remembered state.

**Vocabulary.** The project glossary is authoritative: `GLOSSARY-MAP.md` lists the contexts, each with its own
`GLOSSARY.md`. Memories use its terms and never redefine them; when a memory contradicts the glossary, the memory is
wrong — fix it.
