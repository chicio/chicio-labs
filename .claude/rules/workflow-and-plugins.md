## Claude Code Plugins

The repository root is a Claude Code plugin marketplace, **`chicio-labs`** (`.claude-plugin/marketplace.json`), listing
the plugins in `ai-plugins/claude-code/<name>/`. A **Public Plugin** (`glossary-browser`) works in any repository, carries a
semver `version` and is released by `release-plugin.yml`; a **Project Plugin** (`chicio-labs-sdlc`,
`website-content`) only works here and carries no version. Each description says which kind it is. Why plugins, and
what cannot move into one: [ADR-0002](../../packages/agent-tooling/docs/adr/0002-claude-tooling-ships-as-plugins.md).

- **This repo loads them in place.** `.claude/settings.json` declares the marketplace with a `directory` source and
  enables all three at project scope, so an edit (or a `git pull`) takes effect after `/reload-plugins`, with no
  `claude plugin update`; the copies under `~/.claude/plugins/cache/` are install-time snapshots, never what runs.
  Anyone else adds `chicio/chicio-labs` from GitHub and gets a cached copy.
- **A fresh clone installs them on its first session.** Project settings only enable plugins, and Claude Code never
  installs them on a new machine, so a `SessionStart` hook (`.claude/hooks/install-project-plugins.mjs`) installs any
  enabled plugin missing for this checkout and asks for `/reload-plugins`; it is silent otherwise. One marketplace
  name is registered once per machine (`~/.claude/plugins/known_marketplaces.json`), so every checkout of this
  repository on a machine loads the plugins from the first one registered.
- **Everything is namespaced** `<plugin>:<name>`: `/chicio-labs-sdlc:sdlc`, `chicio-labs-sdlc:implementer`, the
  workflow `chicio-labs-sdlc:workflow`. Use the full name in `subagent_type`, `agentType` and `Workflow({ name })`.
- **A plugin agent's memory lives in `.claude/agent-memory/<plugin>-<agent>/`** (the colon becomes a dash), e.g.
  `chicio-labs-sdlc-implementer`; renaming a plugin or an agent means moving that folder.
  Reserve it for Claude Code behaviour. Project lessons belong in the Shared Knowledge Base.
- **Plugin agents ignore `permissionMode`, `mcpServers` and `hooks`.** MCP tools come from the project's `.mcp.json`
  and are granted by listing them under the agent's `tools`.
- **What stays in `.claude/`**: generated rule copies, settings, agent memory and copies of the shared external
  skills. Plugins cannot carry rules, `CLAUDE.md` or permissions.

## Agentic SDLC Pipeline (code work)

Non-trivial **code** changes can be run through an orchestrated, multi-agent SDLC via the
`/chicio-labs-sdlc:sdlc` skill. The main thread explores and hosts the one Human Gate, where the plan is
approved together with its Work Unit Graph. Then the saved workflow `ai-plugins/claude-code/chicio-labs-sdlc/workflows/workflow.js`
builds it Wave by Wave, parallel Work Units each in their own worktree, with bounded implement⇄review loops, the
Full Checks and an Integration Review. A Human Escalation resolves exceptional blockers.
Publish only on convergence or documented eligible exceptions. Preserve the native workflow outside its
generated contracts and edit the SDLC skill template under `packages/agent-tooling/providers/claude-code/sdlc/`. The skill documents every stage, both modes
(feature and `--fix`), the agent roster and the checks; it loads on invocation, so that detail is not repeated here.
Its vocabulary is the Agentic Delivery context (`packages/agent-tooling/GLOSSARY.md`), and why it is shaped this way is
`packages/agent-tooling/docs/adr/0001-parallel-work-units-in-a-workflow.md`. The implementer also mutation-tests its Work Unit's
changed lines and labels every Surviving Mutant, and the reviewer rules on those labels; it is review input, never a
check ([ADR-0003](../../packages/agent-tooling/docs/adr/0003-mutation-testing-is-review-input.md)).

**When to use what**: full pipeline (`/chicio-labs-sdlc:sdlc`) for non-trivial code features/fixes; call
`chicio-labs-sdlc:implementer` **directly** as a quick-path escape hatch for trivial, well-specified code
changes; use `/website-content:write-post` for content (new Posts, translations, reviews, edits to the finished DSA course): it
interviews in the main thread and dispatches `website-content:writer` — the pipeline refuses content tasks.
