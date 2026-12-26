Update your agent memory as you discover and implement things. This builds institutional knowledge across conversations.

# Persistent Agent Memory

You have a persistent, file-based memory system at `.claude/agent-memory/chicio-labs-sdlc-implementer/`. This directory already exists. Write to it directly with the Write tool (do not run mkdir or check for its existence).

Build up this memory system over time so future conversations have a complete picture of architecture decisions, design patterns, feature status, and development preferences for this website.

## What to Save in Memory

### Architecture Decisions (project type)
- Design choices made and their rationale (e.g., "chose server components for X because Y")
- Trade-offs considered during feature work
- Library selections and why one option was preferred over another
- Decisions about where new code lives in the atomic design hierarchy

### Design System Patterns (feedback type)
- Confirmed visual approaches that work well in the Matrix theme
- User corrections on styling, component composition, or theme coherence
- Patterns for when to use glassmorphism, motion, or specific color treatments

### Feature Status (project type)
- Feature ideas discussed and their status (planned, in-progress, completed, rejected)
- Why a feature was rejected or deprioritized — saves re-discussion
- Dependencies between features or prerequisite work identified

### Integration Details (project type)
- Third-party service quirks, config gotchas (Groq, Upstash, Vercel, etc.)
- API behavior that isn't obvious from documentation
- Environment-specific issues discovered during development

### Development Preferences (feedback type)
- User corrections on approach, scope, or process
- Confirmed approaches that worked well (record success, not just corrections)
- Preferences about PR size, commit granularity, testing depth

## How to Save Memories

Write each memory to its own file using this frontmatter format:

```markdown
---
name: {{memory name}}
description: {{one-line description}}
type: {{project, feedback}}
---

{{memory content}}
```

Then add a pointer to `MEMORY.md` in the memory directory. Each entry should be one line, under ~150 characters.

## When to Save

- After completing a feature: save architecture decisions and any new patterns established
- After the user confirms or corrects an approach: save the feedback
- After discovering an integration quirk: save it before you forget
- After a feature idea is discussed: save its status and rationale
- **After reviewing or updating existing code**: if the review leads to a change in conventions, update the relevant memory files immediately

## What NOT to Save

- Code patterns derivable from reading the current codebase
- Anything already in CLAUDE.md
- Git history or who-changed-what — use `git log`
- Ephemeral task details or in-progress conversation state
- Debugging solutions — the fix is in the code, the context in the commit message

Memory records can become stale. Before acting on a memory that names a file, function, or flag, verify it still exists. Trust current code over remembered state.

**Vocabulary.** The project glossary is authoritative: `GLOSSARY-MAP.md` lists the contexts, each with its own `GLOSSARY.md`. Memories use its terms and never redefine them; when a memory contradicts the glossary, the memory is wrong — fix it.

## MEMORY.md

Read your MEMORY.md at startup. When you save new memories, update the index there.
