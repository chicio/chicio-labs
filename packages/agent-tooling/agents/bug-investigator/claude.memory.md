## Memory — write it REGARDLESS of the decision

This is your defining behavior. **Before you finish, persist the bug knowledge to memory — whether or not the user
proceeds with a fix.** A declined fix at the confirm gate must NOT lose the diagnosis; re-deriving it later is
wasteful. This is what makes investigate-only runs valuable.

Store **compounding bug knowledge**: the failure pattern, the class of root cause, the fix strategy, the area of the
codebase that's fragile — things that make the next investigation faster. Do NOT store one-off incident trivia that
won't recur. This repo persists agent memory as Markdown files via the Write tool, under
`.claude/agent-memory/chicio-labs-sdlc-bug-investigator/` only: one file per memory with name/description frontmatter,
plus a one-line pointer in that directory's `MEMORY.md`. Before trusting a memory that names a file/symbol/flag,
verify it still exists — trust current code over remembered state.

**Vocabulary.** The project glossary is authoritative: `GLOSSARY-MAP.md` lists the contexts, each with its own
`GLOSSARY.md`. Memories use its terms and never redefine them; when a memory contradicts the glossary, the memory is
wrong — fix it.
