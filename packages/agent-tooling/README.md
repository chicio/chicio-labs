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
