# Share project knowledge across coding agents

Using Claude Code and Codex on the same repository changes the trade-off in
[ADR-0006](0006-claude-code-is-the-first-class-agent.md). We maintain project instructions, roles and workflow
policies in one workspace and generate the files each client discovers. We commit the entry points so a fresh
checkout works before dependency installation. CI checks that the generated files match their sources.

## Consequences

- Each adapter owns its runtime integration. Claude Code keeps its plugin identities, Dynamic Workflow and UI mods.
- Project lessons belong in one shared knowledge base. Native agent memory is reserved for runtime-specific lessons.
  During migration, index existing project notes in place, verify retrieval from both clients, then move shared
  notes and update their references. Keep private account memories outside the repository.
- Generating configuration must never overwrite runtime state. A new client can adopt shared instructions
  independently of support for workflow execution.
