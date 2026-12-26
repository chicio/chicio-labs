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
