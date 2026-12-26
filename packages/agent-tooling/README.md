# Agent tooling

Edit [shared instructions](project/instructions.md) or [Claude Code instructions](project/providers/claude-code/instructions.md).
From the repository root run `npm run agents:generate` and commit the sources alongside `AGENTS.md` and `CLAUDE.md`.
Claude imports the shared file before loading its plugin instructions. Keep the generated files in Git so both
clients can start before dependency installation.

Run `npm run agents:check` to detect drift without writing files and `npm run agents:test` to test the generator
in a temporary checkout. Only the two root instruction files are generated. Runtime memory and settings remain
under their respective clients' control.

See [ADR-0010](../../docs/adr/0010-provider-agnostic-agent-tooling.md) for the migration boundary.
