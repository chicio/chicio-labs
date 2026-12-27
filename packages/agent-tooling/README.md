# Agent tooling

Edit [AGENTS.template.md](instructions/AGENTS.template.md) for shared guidance and
[workflow-and-plugins.md](rules/claude-code/workflow-and-plugins.md) for Claude Code. The generated root
AGENTS.md relies on native discovery. Check Claude's project instructions setting and local overrides if absent.

Run `npm run agents:generate` and commit sources and outputs. CI runs `npm run agents:check` without writing.
Use `npm run agents:test` for the generator tests. Generated files are regular files. Edit only their sources.

```mermaid
flowchart TD
    CompositionRoot --> Application
    CompositionRoot --> Adapters
    Application --> Domain
    Adapters --> Domain
    Filesystem --> Application
    CompositionRoot --> Filesystem
```

[CLI](src/index.ts) handles arguments and exit status. The [composition root](src/composition-root.ts) selects capabilities. Domain ports define how guidance becomes
artifacts. Application use cases plan, check and generate them through narrow I/O ports. The filesystem store
checks for unexpected files only in explicitly owned directories. Review obsolete outputs before removing them.

See [ADR-0010](../../docs/adr/0010-provider-agnostic-agent-tooling.md) and the [journal](docs/engineering-journal.md).

## Sharing rules and skills

Edit [rules](rules/) here. The generator keeps Claude's YAML frontmatter at the beginning of each copy in
`.claude/rules/` without rewriting their content. Shared references use repository-root paths. The root AGENTS.md lists each rule's path patterns for clients
that select guidance from instructions. A rule with no paths applies everywhere. This index relies on the
client following the guidance. Claude Code still has its native path matching.

### External skills

The external [exclusions](skills/external/exclusions.json) list uses exact paths relative to the installed skills.
The legacy Vercel archive contains macOS metadata and another copy of the skill. Other ZIP resources are preserved.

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

Commit the installation, lockfile and both generated trees together. Each file in the install is copied to
`.agents/skills/` and `.claude/skills/` with its executable bit. Upstream instructions stay unchanged.
Use the skills CLI to check upstream integrity and agents:check to verify local copies. Remove obsolete
outputs explicitly after reviewing the inventory. The initial lock was migrated without upstream commit pins.

## Project agents

Each folder in [agents](agents/) holds a shared Markdown prompt, original Claude frontmatter and Codex role
metadata. Runtime slots select Claude-specific fragments or Codex text. Keep the Claude plugin and role names
stable so native memory resolves. Codex roles inherit permissions and return learnings to their caller.
The writer can consult the existing DSA conventions read-only pending the knowledge migration.

Run the generator after edits. It owns the Claude plugin agent files and `.codex/agents/*.toml`. It also mirrors
the CodeGraph stdio command from `.mcp.json` into a marked block in `.codex/config.toml`. Other settings stay
outside that block. Trust the project and install CodeGraph locally to use that server.

### Prompt slots

Use `{{pipeline}}` for the process name and `{{sdlc}}` for the Claude namespace prefix (empty for Codex).
The Codex pipeline label describes the process. It does not install a workflow. `{{rules}}` selects the native or
shared rule tree. `{{runtime:memory}}` inserts client instructions from a Claude Markdown fragment or Codex metadata.
Keep shared prose complete. Model selection stays in the client configuration.
