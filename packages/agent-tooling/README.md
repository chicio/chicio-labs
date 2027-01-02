# Agent tooling

See the [Agentic Delivery glossary](GLOSSARY.md) and [context decisions](docs/adr/).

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

[CLI](src/index.ts) handles arguments and exit status. The [composition root](src/generation/composition-root.ts) selects capabilities. Domain ports define how guidance becomes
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
The writer reads DSA conventions by shared note ID. Native memories hold only harness behaviour.

Run the generator after edits. It owns the Claude plugin agent files and `.codex/agents/*.toml`. It also mirrors
the CodeGraph stdio command from `.mcp.json` into a marked block in `.codex/config.toml`. Other settings stay
outside that block. Trust the project and install CodeGraph locally to use that server.

## Website Content

Run these commands once from the checkout root to install the Codex plugin in your profile:

```sh
codex plugin marketplace add .
codex plugin add website-content@chicio-labs
```

Start a fresh session in this repository. Invoke `$write-new-console`, `$write-new-videogame`, `$write-new-manga` or `$write-post`. Claude keeps its existing `/website-content:…` commands. Both plugins depend on this checkout for project data and writer definitions. Keep each client’s plugin cache in sync with the branch under test.

Edit `skills/custom/website-content` and regenerate both plugin trees with `npm run agents:generate`. Collection skills resolve helper paths per client. The Post orchestrator also adapts delegation and memory instructions. Run helper scripts from the repository root. IGDB credentials come from `apps/website/.env.others` with a root fallback.

Website Content 1.3.0 changes the Writer workflow. Refresh an existing Codex installation using the command above.
The --memory path uses `npm run --silent knowledge -- posts` to derive current metadata and proposes durable
editorial lessons for curation. The command no longer creates annual catalogs in Claude memory.

Both plugins include the Python helpers beside their SKILL.md. Run from the checkout root so both copies
share `apps/website/scripts/videogames/igdb-platform-mapping.json`. Review changes to this project data separately.
The generator never writes the mapping.

## SDLC

Run `codex plugin marketplace add .` once for a local marketplace, then
`codex plugin add chicio-labs-sdlc@chicio-labs` and start a fresh session in this repository.
Select `$chicio-labs-sdlc:sdlc` and describe the change. Explicitly authorize delegation and any
intended publication. A single SDLC request covers planning. Features use both `grilling` and
`domain-modeling` after exploration. Fixes use `domain-modeling` to discuss the diagnosis.
Both paths require approval before implementation. The Codex skill uses separate reviewer sessions and a response reference.
The caller must inspect the evidence. Edit `skills/custom/chicio-labs-sdlc/sdlc/SKILL.md` and
regenerate before refreshing the plugin cache.

## Plugin distribution

The plugins live in `ai-plugins/claude-code/` and `ai-plugins/codex/`. Maintain
`.claude-plugin/marketplace.json` and `.agents/plugins/marketplace.json` by hand. CI checks the local registrations
against actual plugin directories and names. The Claude public mods retain their own release metadata.
The Claude SDLC plugin keeps its native workflow. Edit the orchestration outside the generated delivery
contract markers. Edit the skill in `providers/claude-code/sdlc/SKILL.template.md`, policies in `sdlc/policies`
and settings in `sdlc/configuration.json`. The `mutation.script` entry names a root npm script that accepts
`--changed <baseSha>` and file ranges. Its report informs review and stays outside check verdicts. Regenerate and review both skill and script.

For Website Content edit [shared metadata](plugins/website-content/plugin.json) and the adjacent client files.
Bump the Codex version when redistributing cached content. Regenerate and commit both manifests and skill trees.

After a version bump, check the version in the checkout used by the local Marketplace. Run
`codex plugin add website-content@chicio-labs` there and start a fresh session. Generation only writes repository
files. The installed copy can differ from the checkout.

## Plugin composition

1. Create `plugins/<name>/plugin.json` following [Website Content](plugins/website-content/plugin.json).
   Declare each agent once across all definitions. Each key in `skills` selects a directory in
   `skills/custom/<name>/`. Use `{}` for a skill with no shared resources. List filenames from
   `skills/custom/resources/` under that skill's `resources`. Private helpers stay beside the template.
2. Add a JSON file for each target Agent Harness. Claude Code takes an author and Codex takes a version.
   Both accept prompt bindings. The [SDLC definition](plugins/chicio-labs-sdlc/plugin.json) uses
   `agents-only` for Claude Code to preserve native files. The SDLC skill declares `"targets": ["codex"]`
   for the Codex plugin. Without a target list the skill goes to all configured harnesses.
3. Add role sources under `agents/`. Claude Code packages roles with the plugin. Codex discovers them in
   `.codex/agents/`, so installing a plugin elsewhere does not install its project roles.
4. Run `npm run agents:generate`, register new plugin directories in the Marketplaces and run
   `npm run agents:check` and `npm run agents:test`. Review and remove obsolete outputs manually when
   removing a target. Standalone custom skills are outside this model. Upstream skills keep their lockfile.

## Prompt slots

Use `{{skill:write-post}}` and `{{agent:writer}}` to refer to declared members by name.
`{{pluginName}}` and `{{skillDirectory}}` resolve to the plugin name and the deployed skill path.
Use `{{pipeline}}` for the process name and `{{sdlc}}` for the Claude namespace prefix (empty for Codex).
Invoke `$chicio-labs-sdlc:sdlc` from the installed chicio-labs-sdlc plugin to start the Codex process. `{{rules}}` selects the native or
shared rule tree. `{{runtime:memory}}` inserts client instructions from a Claude Markdown fragment or Codex metadata.
Keep shared prose complete. Model selection stays in the client configuration.

## Collection photos

Edit `skills/custom/resources/prepare-photos.py` once for Games and Consoles. Run
`uv run --script packages/agent-tooling/tests/collection-photos.py` for the synthetic photo tests.
Provide a separate cover for Games or logo for Consoles. Use a new entry directory and pass the original
photo paths in the desired order. SVG artwork is rasterized with the checkout's `sharp`, so run `npm install` first.
No source image is overwritten. Manga retains its incremental shelf workflow.

See [Knowledge Management](docs/knowledge-management.md) for the architecture and migration plan.

## Knowledge plugin

Install `chicio-labs-knowledge@chicio-labs` from the local marketplace for the active harness. Start a fresh
session. Claude Code exposes `/chicio-labs-knowledge:knowledge` and `/chicio-labs-knowledge:knowledge-maintenance`.
Codex exposes `$knowledge` and `$knowledge-maintenance` with a project-scoped knowledge-curator agent.
The CLI works independently. See [the guide](docs/knowledge-management.md).

## Verifying delivery

Run `npm run agents:check`, `npm run agents:test` and
`node --test ai-plugins/claude-code/chicio-labs-sdlc/tests/*.test.mjs` from the repository root.
Verify native workflow changes with `claude plugin validate ./ai-plugins/claude-code/chicio-labs-sdlc`.
Contract tests compare the shipped policies and response schemas. These tests run without model calls.
For live behavior use the [manual scenarios](evals/sdlc/README.md) and record the evidence separately.
See [ADR-0006](docs/adr/0006-portable-agentic-delivery.md) for what each harness owns.
