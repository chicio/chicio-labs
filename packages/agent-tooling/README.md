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

### External skills

Install once in [skills/external](skills/external/). The skills CLI owns its local
[lockfile](skills/external/skills-lock.json) and `.agents/skills/` tree. Configure the universal target in
[skills.config.yaml](skills/external/skills.config.yaml). The root script pins the CLI and runs it with
`--prefix .` inside that directory so npm workspace resolution cannot redirect the install to the repository root.

From the repository root, choose the relevant maintenance command.

```sh
npm run agents:skills -- list --project
npm run agents:skills -- add <owner/repo> --skill <name> --project --agent universal
npm run agents:skills -- check --project
npm run agents:skills -- update --project
```

After a change, verify the local installation and regenerate the entry points.

```sh
npm run agents:skills -- install --frozen-lockfile --dry-run
npm run agents:generate
npm run agents:check
npm run agents:test
```

Review and commit the installed files, lockfile and links together. The generator links both root discovery
directories (`.agents/skills/<name>` and `.claude/skills/<name>`) directly to the same installed directory.
Use a checkout that preserves Git symlinks. Do not edit through a link. Choose skills that work unchanged across
clients. Update or replace incompatible skills upstream. The generator never rewrites third-party instructions.

Generation runs offline after npm dependencies are installed. It checks inventory and links. The skills CLI
checks content against its lockfile. The initial v2 hashes describe the files tracked in Git, with source paths
retained from the v1 lock. Use Git to restore this snapshot since the original entries lacked upstream commit pins.

Review obsolete generated links before removing them after a rename or removal. Generation never deletes paths
automatically. Claude plugin skills and native agent memory remain outside the generated directories.

## Project agents

Each folder in [agents](agents/) holds a shared Markdown prompt, original Claude frontmatter and Codex role
metadata. Runtime slots select Claude-specific fragments or Codex text. Keep the Claude plugin and role names
stable so native memory resolves. Codex roles inherit permissions and return learnings to their caller.
The writer can consult the existing DSA conventions read-only pending the knowledge migration.

Run the generator after edits. It owns the Claude plugin agent files and `.codex/agents/*.toml`. It also mirrors
the CodeGraph stdio command from `.mcp.json` into a marked block in `.codex/config.toml`. Other settings stay
outside that block. Trust the project and install CodeGraph locally to use that server.

## Website Content

Run these commands once from the checkout root to install the Codex plugin in your profile:

```sh
codex plugin marketplace add .
codex plugin add website-content@chicio-labs
```

Start a fresh session in this repository. Invoke `$write-new-videogame`, `$write-new-manga` or `$write-post`. Claude keeps its existing `/website-content:…` commands. Both plugins depend on this checkout for scripts and writer definitions. Keep each client’s plugin cache in sync with the branch under test.

Edit `skills/custom/website-content` and regenerate both plugin trees with `npm run agents:generate`. Only the Post orchestrator uses provider slots. Native manifests stay with each client. Run helper scripts from the repository root. IGDB credentials come from `apps/website/.env.others` with a root fallback.

Before the knowledge migration, exercise one distinct videogame per client on branches from the same reviewed revision. Compare metadata, console paths, images, gameplay, previews and CI. Record any manual fixes. Keep the two content PRs separate.
