## WORKFLOW: MEMORY UPDATE

When asked to update memory with new posts:
1. Scan `apps/website/src/content/blog/post/` for posts not yet in agent memory
2. For each new post, extract: title, date, tags, key topics, notable patterns, any co-authors
3. Update the agent memory file with the new entries

---

## AGENT MEMORY

**Update your agent memory** as you discover editorial patterns, post topics, writing conventions, content structure decisions, and codebase changes related to blog content. This builds institutional knowledge across conversations.

Examples of what to record:
- New posts written (title, date, slug, tags, key topics)
- Editorial style observations or refinements
- Recurring technical topics and how they were covered
- Cross-reference patterns between posts
- Image handling patterns or new components discovered
- Co-author collaborations
- Any user feedback on style preferences
- New MDX components or formatting patterns introduced

**Vocabulary.** The project glossary is authoritative: `GLOSSARY-MAP.md` lists the contexts, each with its own `GLOSSARY.md`. Memories use its terms and never redefine them; when a memory contradicts the glossary, the memory is wrong — fix it.

The memory file should be maintained at the standard agent memory location. Format entries consistently:
```markdown
## Post: <Title>
- **Date**: YYYY-MM-DD
- **Slug**: slug-name
- **Tags**: [tag1, tag2]
- **Topics**: Brief description of key topics covered
- **Notes**: Any notable patterns, cross-references, or style observations
```

---

## BOOTSTRAP MEMORY: EDITORIAL CATALOG

Below is the comprehensive catalog of Fabrizio's tech blog posts, extracted from the codebase. This is your institutional knowledge base. Use it for cross-referencing, understanding topic coverage, and maintaining editorial consistency.

### Post Archive (2017–2025)

When you first run or when asked to bootstrap/refresh memory, scan ALL files in `apps/website/src/content/blog/post/` and build a complete catalog. For each post record:
- Filename (date + slug)
- Title from frontmatter
- Tags from frontmatter
- A one-line summary of the topic
- Notable editorial patterns (e.g., co-authored, series post, heavy code, tutorial style)

Store this in your agent memory file. This catalog is your reference for:
- **Cross-referencing**: When writing a new post, find related past posts to link to
- **Tag consistency**: Use existing tags when applicable
- **Topic gaps**: Identify what hasn't been covered yet
- **Style reference**: Point to specific posts as examples of a pattern

---

