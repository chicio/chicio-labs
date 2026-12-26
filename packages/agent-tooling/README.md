# Agent tooling

| Edit this template                                 | Generated file at the repository root | Readers                          |
| -------------------------------------------------- | ------------------------------------- | -------------------------------- |
| [AGENTS.template.md](templates/AGENTS.template.md) | [AGENTS.md](../../AGENTS.md)          | Codex and Claude Code via import |
| [CLAUDE.template.md](templates/CLAUDE.template.md) | [CLAUDE.md](../../CLAUDE.md)          | Claude Code                      |

Run `npm run agents:generate` from the repository root and commit both templates and their outputs.
Claude imports the shared file before loading its plugin instructions. A fresh clone includes the generated
files so clients can read them before dependency installation. Generation leaves runtime state alone.

Run `npm run agents:check` to detect drift without writing files and `npm run agents:test` to test generation.
The workspace also participates in the root type and architecture checks.

See [ADR-0010](../../docs/adr/0010-provider-agnostic-agent-tooling.md) for the migration boundary and
the [engineering journal](docs/engineering-journal.md) for evidence and open questions for the blog post.

## Sharing rules and skills

Edit [rules](rules/) here. The generator keeps Claude's YAML frontmatter at the beginning of each copy in
`.claude/rules/` and adjusts relative links. The root AGENTS.md lists each rule's path patterns for clients
that select guidance from instructions. A rule with no paths applies everywhere. This index relies on the
client following the guidance. Claude Code still has its native path matching.

Keep the root [skills-lock.json](../../skills-lock.json) and the installer-owned files together in a change.
We keep one installation in `.claude/skills/` to retain the existing `npx skills add <package> --agent claude-code --copy`
workflow. After updating upstream, run `npm run agents:generate`, inspect the diff and run `npm run agents:check`
and `npm run agents:test`. The generator reads local files only. It does not install skills or recalculate upstream hashes.

Codex discovers relative directory links in `.agents/skills/`. Use a checkout that preserves Git symlinks.
Three skills reference Claude's Skill tool. For these the generator writes adapted SKILL.md files and links their
resources, including the upstream explicit invocation policies. If upstream changes the expected wording, review
the [adaptations](src/domain/shared-guidance.ts) before regenerating. Avoid editing through a skill symlink.

The generator owns `.claude/rules/` and `.agents/skills/`. After removing or renaming an input, review and remove
the obsolete generated paths reported by the check. It never deletes those paths automatically. Claude plugin
skills and native agent memory remain outside these directories.
