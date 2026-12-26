# Building agent tooling for Chicio Labs

Working notes for the Website Post. Add evidence with each PR. Write the Post with the writer after the shared
knowledge base and both SDLC implementations have been exercised. Keep private prompts, credentials and raw
memory contents out of the article.

## Starting question

Could I switch coding clients halfway through a feature and still benefit from what the previous reviewer learned?
A second question came from a colleague considering a similar setup. Which pieces could travel to another repository?

[ADR-0006](../../../docs/adr/0006-claude-code-is-the-first-class-agent.md) explains why one client used to be enough.
Before commit `7e32767b`, the root Claude file already imported `@AGENTS.md`. Adding a second active client changed
the cost of maintaining shared instructions. [ADR-0010](../../../docs/adr/0010-provider-agnostic-agent-tooling.md)
records the new decision.

### What the brainstorming changed

- A one-time import would leave two editable copies. Generating tracked entry points adds diff noise but lets
  both clients start on a fresh checkout. CI can detect drift.
- Synchronizing memory directories would require understanding two native storage lifecycles. Filtering by
  provider would hide a Claude reviewer's lesson from a Claude implementer. The intended migration indexes legacy
  notes in place before moving portable lessons into one shared store. Runtime behavior stays local to the client.
- A common JavaScript runner looked plausible because the [workflow tests](../../../claude-plugins/chicio-labs-sdlc/tests/workflow.test.mjs)
  inject agent responses. Those six deterministic tests exercise decisions about review findings. They do not
  measure reviewer quality or reproduce Claude's replay behavior. Preserve native execution and test shared decisions.
- Image Peek and Glossary Browser stay native. Packaging another client is only useful where a real task needs it.

## PR 1 — Generating the two entry points

The initial generator called its shared input `project/instructions.md`. A reader had to open it
to discover which file it produced. The templates now name their targets directly. The shared body lands in
`AGENTS.md`. The Claude file begins with one import followed by its own plugin dispatch instructions.
Changing a shared sentence therefore changes just one generated file.

The [CLI](../src/generate-project-instructions.ts) wires the filesystem adapter into the application.
The [renderer](../src/domain/project-instructions.ts) accepts strings. The check operation only receives a reader.
The generation operation also receives a writer. Both calculate changes before any write.
Dependency Cruiser restricts imports in the domain and application layers.

Reproduce with `npm run agents:generate`, `npm run agents:check` and `npm run agents:test`. The in-memory test
counts writes across identical runs and a shared edit. Temporary checkouts cover missing and manually edited outputs.
These checks establish file behavior. Record actual client discovery in fresh sessions separately.

The first push failed before reaching GitHub. Labs Hub discovers every workspace, including private tools.
Registering Agent Tooling in both the catalog and the Hub made the generator part of the documented workbench.

## PR 2 — Separate capabilities

An early generator loop named two client folders inside the application. Review showed that two clients may
share a discovery path while needing different rule rendering. We split these capabilities, tested a third
client and kept skill installation in a separate PR. The universal renderer emits a rule index and Claude
keeps its native selectors.

## PR 3 — One installation, two discovery paths

The first implementation linked Codex back to Claude and rewrote three instructions mentioning the Skill tool.
Review exposed an unwanted dependency. Removing Claude would also remove Codex's sources. An isolated Codex
profile discovered all six original Matt Pocock skills, so we removed the text substitutions and adopted a
single universal installation. A skill that needs a client-specific content patch is a poor shared dependency.

A local fixture showed that bare npx resolved the npm workspace instead of the nested directory. With
`--prefix .`, skills 1.12.2 installed the fixture and wrote its lock inside `skills/external/`. Each client gets
one relative link per skill. All 275 tracked upstream files moved unchanged. The v1 lock failed verification
for six Vercel skills. We used the CLI to install the tracked snapshot locally and generate v2 hashes, preserving
the original GitHub sources and skill paths. This verifies the checked-in snapshot, not a fresh download of HEAD.
An ignored Archive.zip also changed one local result, which is why the clean checkout matters.

The nine rule sources live in the package. Claude still sees the original path selectors, while the Codex entry
point lists paths. With a temporary CODEX_HOME, Codex app-server skills/list found all 14 unmodified skills enabled.
Discovery and filesystem checks do not prove how each client follows instructions. Record a real invocation later.

## PR 4 — Seven roles, two renderers

We split Claude frontmatter and native memory instructions from the common role bodies. Compare the reviewer's
write policy on both clients. Claude can write its native project notes while the Codex reviewer reports findings
to the caller. Verify the Claude outputs against the previous commit and parse every generated TOML file.
Codex inherits permissions. A prompt asking for read-only behavior is not a sandbox. CodeGraph uses the same
stdio command from both clients. Interactive dispatch and knowledge migration are separate experiments.

## Workbench review at the end of PR 7

The [live Workbench](https://labs.fabrizioduroni.it/#workbench) at the start of the migration labels Chicio Labs SDLC
and Website Content as Claude Code skills. PR 1 adds Agent Tooling as a generator. Revisit all three descriptions
after the SDLC and knowledge work lands, before drafting the Post.

- Update names, types, descriptions and links in `packages/labs-catalog/src/catalog.ts`. Check the Workbench
  introduction in `apps/labs-hub/src/lib/catalog.ts` against the final scope.
- Follow the Docs and source links through `apps/labs-hub/src/lib/registry.ts`. Update the linked READMEs and
  Agentic Delivery glossary to explain shared policies, provider adapters, knowledge retrieval, native memory
  and how to invoke each supported workflow. Describe only behavior verified on each client.
- Keep Glossary Browser and Image Peek Claude-specific. Repair links only if their targets move.
- Build Labs Hub and check the rendered cards, Docs pages and outgoing links. Repeat on the deployed site
  after merge and record any differences here for the writer.

## Evidence to collect before drafting

| Planned PR          | Question to answer with an example                                                                                                                                               |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 3 · External skills | Which upstream skill needed an adapter, and did a lockfile update preserve it?                                                                                                   |
| 4 · Agents          | Show one role rendered for each client. Which permissions can each enforce?                                                                                                      |
| 5 · Website Content | Add one videogame per client. Record manual corrections, screenshot outcomes and MDX checks. Compare equivalent steps.                                                           |
| 6 · Knowledge       | Baseline before migration was 188 notes and four indexes. Reconcile migrated, merged and native notes. Demonstrate retrieval in both directions and check for duplicate results. |
| 7 · SDLC            | Run the same blocked-unit scenario in both clients. Compare review, escalation and resume behavior against the deterministic tests.                                              |
| 8 · Post            | Give the writer these notes and the merged PRs. Verify every claim against the final code and distinguish client observations from guarantees.                                   |

For each entry include the change or commit, the alternative considered, one concrete example, how it was
checked and anything still unknown. Record failed experiments as well as successful runs.

## PR 5 — Website Content

The two collection skills share their full text. The Post interview and approval gates are shared too, but dispatch, follow-up and memory handling differ. Codex reports proposed notes until the knowledge migration. Claude retains its writer protocol. Keeping the scripts and mutable IGDB mapping in the checkout avoids writing to a plugin cache.

A clean temporary Codex profile discovered the three skills only after registering the local marketplace and installing the plugin. Claude validated its manifest with a missing-version warning. These checks cover packaging. The paired videogame exercise still needs real content and separate sessions.
