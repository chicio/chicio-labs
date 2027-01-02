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
- A common JavaScript runner looked plausible because the [workflow tests](../../../ai-plugins/claude-code/chicio-labs-sdlc/tests/workflow.test.mjs)
  inject agent responses. Those six deterministic tests exercise decisions about review findings. They do not
  measure reviewer quality or reproduce Claude's replay behavior. Preserve native execution and test shared decisions.
- Image Peek and Glossary Browser stay native. Packaging another client is only useful where a real task needs it.

## PR 1 — One entry point

The first version imported AGENTS.md from CLAUDE.md. Review identified native AGENTS.md support in Claude Code.
The shared template generates one root file. An unconditional Claude rule preserves runtime instructions.
The composition root selects implementations. Domain ports own rendering and application ports own I/O.
Registering the workspace in Labs Hub was required by the catalog checks.

## PR 2 — Scoped rules

The same shared rules feed a path index and Claude's native rule files. The index is guidance, while Claude
matches paths at runtime. Keep native rules out of the index. The store checks explicitly owned trees for stale files.

## PR 3 — One installation, two distributions

The prototype linked both clients to one installation. Review favored predictable checkout and plugin behavior
over smaller diffs. A single distributor copies bytes and executable bits to two destinations. Test with a third
destination to show that the implementation is independent of the client.

## PR 4 — Seven roles, two renderers

We split Claude frontmatter and native memory instructions from the common role bodies. Compare the reviewer's
write policy on both clients. Claude can write its native project notes while the Codex reviewer reports findings
to the caller. Verify the Claude outputs against the previous commit and parse every generated TOML file.
Codex inherits permissions. A prompt asking for read-only behavior is not a sandbox. CodeGraph uses the same
stdio command from both clients. Interactive dispatch and knowledge migration are separate experiments.

## PR 5 — Website Content

The two collection skills share templates with a client-specific script directory. The Post interview and approval gates are shared too, but dispatch, follow-up and memory handling differ. Codex reports proposed notes until the knowledge migration. Claude retains its writer protocol. Keeping the scripts and mutable IGDB mapping in the checkout avoids writing to a plugin cache.

A clean temporary Codex profile discovered the three skills only after registering the local marketplace and installing the plugin. Claude validated its manifest with a missing-version warning. These checks cover packaging. The paired videogame exercise still needs real content and separate sessions.

## PR 6 — Plugin layout and the native boundary

Maximize portability while preserving each client's native capabilities. The Claude workflow still runs through
`Workflow()`, with its existing identity, replay, parallelism and native agent memory. The move to
`ai-plugins/claude-code/` preserved workflow.js byte for byte. Six scenario tests and 30 mod tests passed.
Scenario tests stub the agents. They do not measure model quality or exercise a real replay.

The marketplace is an editorial choice. Keep both catalogs manual, including native public plugins and their
independent release metadata. Generate the two Website Content manifests from one identity and client metadata.
Check local paths, duplicate entries and manifest names in CI. A clean Codex profile installed version 1.0.1 with
three instructions and three Python helpers. Rebuilding Labs Catalog before Labs Hub mattered because the Hub
reads the built package. Recheck the public links after deployment.

After the first six PRs merge, use two distinct games on the same baseline. Record the branch, client version,
discovery, manual edits, mapping changes, image selection and CI results. Defer the knowledge migration until then.

For PRs 8 and 9 extract process policy incrementally. Preserve Claude's native workflow and verify the same
decisions with shared scenarios. Before choosing a Codex runner, test subscription authentication, agent discovery,
permissions, worktree isolation, structured results, resumption and usage limits. Avoid assuming SDK parity.

## Workbench review at the end of PR 10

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
| 6 · Plugins         | Show the two installed packages and compare one generated resource with its source.                                                                                              |
| 7 · Knowledge       | Baseline before migration was 188 notes and four indexes. Reconcile migrated, merged and native notes. Demonstrate retrieval in both directions and check for duplicate results. |
| 8 · Contracts       | Verify wave limits, retries, mutation review and escalation in deterministic fixtures.                                                                                           |
| 9 · SDLC            | Run the same blocked-unit scenario in both clients. Compare review, escalation and resume behavior against the deterministic tests.                                              |
| 10 · Workbench      | Check the deployed plugin links and client-specific invocation instructions.                                                                                                     |
| 11 · Post           | Give the writer these notes and the merged PRs. Verify every claim against the final code and distinguish client observations from guarantees.                                   |

For each entry include the change or commit, the alternative considered, one concrete example, how it was
checked and anything still unknown. Record failed experiments as well as successful runs.

## Review decisions

The workflow remains native. Keep the Claude JavaScript runtime, replay and parallelism when extracting shared
policies later. In the filesystem adapter an executable check compares Unix execute bits for distributed scripts.

Distribute rules unchanged. Repository-root references in the shared prose work for readers of both the source
and the generated rule. Claude-only links may use their final destination. Test byte equality.

Read the external installation once before distributing to both clients. Inlining this I/O inside flatMap would
scan all files twice. Keep the read explicit and separate it from rendering. Likewise read shared rules once for the index and Claude distribution.

Remove the diagnosis sentence fragment and constant instruction slot. Claude keeps its native model selection
and memory behavior. A pipeline name in a Codex role is descriptive until the later workflow integration.

Ship recursive skill resources with each client. Scripts use one repository mapping for IGDB so regeneration
cannot overwrite learned platform identifiers. Keep credentials outside both plugins.

## Review before the two-game trial

The [Agentic Delivery glossary](../GLOSSARY.md) and its three ADRs moved together. The domain covers both
harnesses. Clients expose the harness, which manages execution, while model providers supply inference.
The [Claude Code overview](https://code.claude.com/docs/en/how-claude-code-works) and
[Codex platform description](https://developers.openai.com/blog/codex-as-a-platform) informed the distinction.
We updated the vocabulary manually this time. Future interviews use the existing grill-with-docs process.

Separate CLI parsing from dependency composition. Use sibling links in rules to preserve both discovery paths.
Keep the legacy Vercel archive exception in external installation metadata. Both editorial plugins now use
`apps/website/scripts/videogames/igdb-platform-mapping.json` because those identifiers belong to the Website.

## Website Content field trial — 27 December 2026

Two fresh sessions used the Website Content Skill on different physical PS5 games from the same baseline
(`b1319f62`). The prompts supplied a cover and three photos and explicitly requested conversion, research,
browser checks and a PR. These steps go beyond the Skill's manual asset checklist. The operator reported
roughly five minutes per run, default model selection and no manual intervention during either run.
Codex used about 4% of the short usage window and 1% of the weekly allowance according to the operator.
Exact model IDs, reasoning settings and comparable Claude usage figures were not recorded.

| Verified in Git      | [Codex #987](https://github.com/chicio/chicio-labs/pull/987) | [Claude Code #988](https://github.com/chicio/chicio-labs/pull/988) |
| -------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------ |
| Revision             | c93db102                                                     | 07a26fb4                                                           |
| Game                 | Final Fantasy Resonance                                      | Kingdom Hearts Collection [I～III]                                 |
| Three personal JPEGs | 4032 × 3024, 7,849,716 bytes total                           | 2048 px long edge, 1,298,926 bytes total                           |
| Commits              | 3                                                            | 1                                                                  |

Each diff added one MDX file, a cover, three personal photos and three 1280 × 720 screenshots.
All seven image paths matched the MDX. No personal JPEG contained EXIF or XMP. Each generated filesystem
and search document collection gained exactly one entry and retained all prior entries. Neither PR changed
the Skill or its scripts. A simulated merge conflicted in both public JSON indexes. After integrating one PR,
regenerate both indexes from the combined content before merging the second and check both games are present.

The session reports describe different recovery paths. Codex reselected screenshots after unrelated imagery
appeared. Claude Code recovered from a misspelled source directory and reported 203 passing local E2E tests
using Chromium 1255 instead of the expected 1260. The final Kingdom Hearts screenshots look cinematic.
Both supplied covers differ in rating region from the reported European copies. The agents kept the supplied art.
The acquisition year was inferred or defaulted, not independently confirmed.

The same editorial workflow completed in both harnesses. Different games and a single run each cannot rank
the harnesses. The roughly sixfold difference in stored photo bytes does not measure browser transfer size.
Consider a shared photo policy, metadata removal, a screenshot relevance check, explicit slug handling and
a post-build index checklist. Repeat on the same inputs to measure consistency before attributing differences
to the harness. Keep these changes separate from the content PRs.

## From the field trial to a Console skill

The harnesses interpreted "preserve quality" differently. Games and Consoles now share one photo helper
with EXIF orientation, a 2048 px maximum long edge, metadata removal and separate cover or logo handling.
Manga keeps its 1600 px shelf workflow because it also appends to existing galleries and rewrites MDX.
The Game skill discovers Consoles from their content files. The screenshot picker preserves provider order
for identical inputs. Relevance still needs visual judgment.

Four owner photos of a handheld were processed in temporary storage with a stand-in logo. All four outputs
were 2048 × 1536 without EXIF or XMP. No personal photo or hardware identifier is a test fixture.
A fresh-session Console run with confirmed model, acquisition year and correct artwork remains to be tested.

## Declarative plugin composition and Codex discovery

Adding Console support exposed three separate decisions in TypeScript. One list selected skills, another
selected recipients of the photo helper, and a writer exception routed agents. Moving these decisions into a
Plugin Definition lets the author review them together. Harness adapters retain command syntax, manifest
formats and agent locations. The SDLC definition generates only roles. Claude Code still runs its native
Dynamic Workflow. Public mods and Marketplace registration remain manual.

The generator rejects unlisted custom skills. Every custom skill we maintain ships in a plugin, so a separate
distribution mechanism would add a second installation path without a consumer. Revisit when a real project
skill needs to ship independently. A synthetic plugin test exercises both targets, role references and a
shared helper with no changes to generator code. The existing outputs passed the drift check unchanged.

In a temporary trusted checkout with isolated CODEX_HOME, Codex CLI 0.180.0-alpha.5.1 installed a probe plugin.
A local mock endpoint captured the initial request. It exposed the plugin skill and the project control role
in the agent tool description. The role under the installed plugin's agents directory was present on disk but
absent from that description. Keep project TOML files and repeat this probe if plugin discovery changes.
This measured discovery on one CLI build. Desktop discovery and actual delegation need separate validation.

Website Content also exposed a distinction between the checkout, installed cache and active session.
The older checkout and session pointed at 1.1.0. After updating main and installing from the local Marketplace,
the cached 1.2.0 skills matched the generated tree byte for byte. Keep installation separate from generation
so CI and branch switches cannot change a developer's profile.

## K1 · Separate generation from project knowledge

The generator plans a complete inventory of outputs. Applying that ownership model to accumulated notes
would risk overwriting project history. Move generation intact behind its own composition root and enforce
module boundaries for both trees. The generator drift check and the original 13 tests verify compatibility.
Keep configuration local and revisit portability only with a real second consumer.

## K2 · Note identity and relations

Use UUIDv7 for new IDs so parallel work needs no central counter. The scope comes from the path.
Derive replacement status from incoming supersedes edges. Redirects must have one destination, and cycles
in redirects or prerequisites fail validation. Related notes may link both ways. Tests cover each distinction.
Unknown historical dates remain absent.

## K3 · Distributed storage

Discover actual npm workspaces plus root. The CLI reads a flat docs/knowledge folder per owner.
Validate the prospective graph before writing and reject symlinks. Scope moves remain explicit Git operations.
The round trip exercises a fresh workspace and an update. Pattern checks catch some secrets, so human
privacy review remains necessary.

## K4 · Lexical retrieval

BM25 scores token matches with k1=1.2 and b=0.75. Title terms count twice. Context boosts apply to matching
candidates only. Last verification breaks ties. Rebuild the local postings on any corpus change until
measurements justify incremental updates. Tests exercise canonical, historical and compact results.

## K5 · Baseline on the original 188 files

The four indexes identify 186 distinct files. Two reviewer notes are absent and one implementer file has no
frontmatter. Some historical descriptions contain unquoted colons, so the read-only adapter extracts only
the name and description lines and retains the original hash. Native writes stay untouched.

The six manually selected targets have one query of each kind. Initial top-five hits were 6/6 literal,
5/6 English paraphrases and 3/6 Italian questions. Overall Recall@5 was 14/18 and truncated MRR@5 was
0.713 with no duplicate IDs. Mean JSON length was 2,123 characters, not a token count. The query batch
took about 4 ms on one run excluding file reads and indexing. This small authored sample favours exact
terms. Keep the misses and remap targets through the migration report before comparing the new corpus.

## K6 · Installable knowledge tools

A second full plugin exercises the declarative generator. Its Curator belongs to one definition and ships as
a Claude plugin agent and Codex project role. Both skills share the CLI. Maintenance flags missing and newer
committed source references for review without changing notes. Dates have day precision and cannot detect
same-day changes. Keep review and actual validation distinct.

## K7 · Collect observations without changing the workflow verdict

Optional schema fields preserve findings per unit and integration. A partial-run fixture confirms separation.
The main thread queues sanitized observations and acknowledges batches after processing. Recovery works
inside the same worktree after enqueue, not for unreturned results or deleted worktrees. Retain the worktree
when interrupted. Keep the native writer and role policies during the parallel-read migration gate.

## K8 · Rehearse the migration

Reconcile 188 files against original hashes and exercise 186 proposed Markdown round trips in a temporary
workspace. One redirect, six stale entries and nine archived catalogs preserve historical evidence.
The preview recovered one additional target on the same small evaluation set. Actual cross-harness
discovery and the semantic review are separate gates before retiring native memory.

### K8 · Materialization

Claude Code CLI and Codex both returned the legacy reviewer timeout note first and then the same UUID
from the migrated corpus. The Claude session also recovered the single-worker retry instruction without
seeing it in the prompt. The 186 shared files matched the normalized migration output. Keep historical
Markdown bodies out of formatting rewrites and verify their structure with the knowledge validator.

## K9 · Cut over both harnesses

Keep four Claude memory directories and two runtime entries. The annual Writer catalogs are historical
evidence. Derive current Post metadata on demand. Bump Website Content for Codex to 1.3.0 so installed
copies can pick up the revised --memory contract. The 18 queries on the actual migrated corpus retained
15 hits in the first five results, MRR@5 0.764. Compare the synthetic two-way test in the migration report
with a future full SDLC run to measure automatic curation and cost separately.

## K10 · Make state and ranking dependencies explicit

A CLI invocation masked an old snapshot after writes. A same-instance test now creates, renames, reads and
searches the updated note. The library publishes a new graph after successful persistence. Retain the BM25
closure for precomputed corpus statistics and test its numeric score. Move role names to the composition
root, including a regression for the unknown role constructor. Rename appliesTo before the first merge
of schema v1. The original migration report retains its source hashes. See governance issue #1014.

## K11 — Candidate handoff and independent retrieval labels

The main thread invokes enqueue-workflow with the native result. Only the extraction, validation and
local queue are deterministic. No workflow side effects or new permissions are required. A fingerprint
covers the complete normalized batch including origin. A changed batch can repeat an earlier observation,
so the Curator still checks for semantic duplicates. Test partial results, retries and acknowledgement.
Freeze the 18 queries with Knowledge Note IDs and guard two critical hits while tracking broader quality.

## K12 — Response contracts belong to invocations

The Bug Investigator runs before the Dynamic Workflow. Its report needs a concrete example and a
main-thread check before the Human Gate, even when the diagnosis ends there. Seven reporting roles
now receive the example in both harnesses. The Curator consumes findings and stays outside this loop.

Derive the example and JSON Schema from the inbox validator without origin. The entry point composes
generation and knowledge across the package boundary. Only a marked region of the native workflow
is generated. The five response schemas require knowledgeCandidates, allowing an empty array.
Missing or duplicate markers fail generation. Tests check schema parity, required fields and both
harness outputs. Local workflow tests use simulated responses. Whether a model selects the right
findings still needs an eval, and standalone dispatch still relies on the caller.

Use the existing `{{candidateResponse}}` binding in role templates. The filesystem reader returns the
original text and the renderer reports a missing binding by name. Shared agent bindings stay separate
from skill templates. Only the executable workflow needs paired markers to preserve hand-written code.

## S0 — Collect Knowledge Candidates independently of the outcome

The SDLC workflow returns the integration status directly. Its former inbox validator allowed only
partial, converged, escalated and exhausted. An integration ending in failed, blocked or environment
could therefore discard findings from completed Work Units before extraction.

Keep workflow structure in the Claude Code SDLC plugin. It extracts candidates before verdict routing and passes
them to the same collection method as `collect`. This lets any producer supply an array without
inventing a workflow result. The inbox validates every candidate and retains the existing sorted
fingerprint and local receipts. Identical sets from different sources share an acknowledgement when
their origin fields also match. Standalone `enqueue` keeps separate UUIDs for independent submissions.

The storage tests pin an existing fingerprint and exercise a real CLI retry through a failed workflow
followed by acknowledgement and replay. A changed set still creates another batch, so the Knowledge
Curator handles partial overlap. Recovery still depends on the caller submitting findings and keeping
the worktree cache. Whether partial overlaps warrant finer tracking remains open.

The Codex skill spike needed two rounds for implementation and one for guidance. An external session
verified the blocked checks against matching hashes, supplied the build environment and published the PR.
The first review missed coupling in the Knowledge CLI despite passing tests. Move extraction and its
tests to the producer and retire enqueue-workflow. Keep cross-boundary tests in the integration suite.
The trial covered a real review loop, not parallel writes or a fully autonomous release.
Explore the Shared Knowledge Base as a futuristic 3D space of memories. Aim for a striking first
impression and let the reader follow connections from one memory to the next without losing their
sense of place. One interaction to prototype is a camera journey from the whole graph to a single
readable note, with its closest connections still visible.

Keep the rendering choice open. Compare TypeGPU, already used in Matrix Rain, and Three.js using
the same scene and the same navigation task. This is a design brief for the future SDLC trial.

## S1 — Delivery configuration

Map responsibilities to registered roles and check keys to real npm scripts. Reject incomplete assignments,
nonpositive limits, conflicting keys and stale script names during generation. The trial needed a Permission
Request for local execution. It also exposed a missing environment and showed why an exception cannot
replace an actual check. Keep these separate from planned approval and from review budgets.

## S2 — Share review, planning and delivery contracts

Extract five response shapes from the saved script. Keep the merge response local to Claude Code.
The shared projection derives required check keys from configuration and accepts an explicit unavailable
outcome. Policy fragments reference responsibilities. A fixture changes a check and review budget to
verify both projections. The adapters start consuming them in S3 and S4.

## S3 — Native Claude Code execution

Generate policy text, role references, budgets and response schemas. Keep the saved script, Work Unit
scheduling, merge schema, rebuttal history and replay native. Explicit exceptions retain the failed evidence
and propagate to the final verdict. Missing required checks and Live QA no longer imply success. Tests use
scripted agent replies, so actual scheduling and model behavior still need a live trial.

## S4 — Codex skill

Replace the worktree-specific experiment with a project plugin using the existing Codex roles.
The skill runs the review loop in prose and links to the same five response schemas as Claude Code.
The schema reference guides the caller. It cannot force structured output from a standalone subagent.
Skill targets give Codex its orchestration without replacing the Claude release checklist. The marketplace
entry makes installation available. It does not update an existing client cache.

In a disposable CODEX_HOME, the local marketplace installed 1.0.0 byte-for-byte, and skills/list
returned chicio-labs-sdlc:sdlc enabled. Use that qualified name in instructions. This verifies
discovery separately from the earlier live experiment with the personal spike skill.

## S5 — Verify the shipped process

Compare the five actual Codex reference objects to the declarations embedded in the native script and
compare the two policy sections after removing role qualification. Generate check instructions for the
implementer and gate runner from the same configuration. Exercise acceptance propagation, unavailable
checks and missing reviewers with simulated replies. Keep three small live scenarios for later human
observation. Schema equality does not prove that an agent ran the checks or reviewed independently.

The Claude manifest validator found the native workflow and both skills. It warns that this Project
Plugin omits a release version by design. During the stacked PR checks a Labs Hub content test exceeded
its five-second limit and a design-system timing assertion failed on separate runs. Treat these signals
separately from contract tests and report retries.

### S2 review — isolate policy rendering

A memory-only test substitutes a reviewer and mutation script. Mutation stays outside check verdicts.
The filesystem reader owns ordering and the caller supplies the directory. Separate response schemas
describe the five reports. Keep npm until another runner needs support.

### S3 review — native workflow inputs

Read templates and the saved workflow at composition time. The native prompts, reviewer permissions
and agent instructions follow the configured mutation script. Cross-role handoffs use responsibility
names so changing the reviewer does not redirect an implementation to a stale agent. Self-invocation
examples remain specific to each role. Verify the generated workflow with its native simulation tests.

### S4 review — keep invocation local

One read supplies both renderers. Codex receives the same mutation command as Claude Code.
AGENTS.md delegates explicit requests to the installed plugin. Keep invocation syntax in the
plugin documentation and check discovery again after installation.

### S5 review — verify the mutation command across artifacts

Check both skills, implementation and review instructions and Claude permissions against the
configured script. These checks cover generated text. Live permission prompts still need observation.

### E1 — independent review and incomplete evidence

Both local sessions took about five minutes. Model and token usage were unavailable. The owner
reported only plan approvals. Both harnesses reported Accepted with Exceptions. An explicit waiver
could not be independently confirmed. The Codex plan did not mention one. Treat authorization as
unverified and require explicit scope before accepting a failure.

Both started at the same disposable baseline with an unregistered workspace. Labs Hub rejected it
during tests and build. This setup error predates the implementation. It does not establish E2 or E3.
Both produced the same Set-based helper. Codex passed three tests and reported one combined review.
Claude Code passed seven and reported two integration rounds, including a no-change fix attempt.
Independent review was reported in both sessions. No controlled ordering defect reached review.
Afterwards both suites caught sorting in temporary copies and both missed trimming whitespace.
These probes establish test sensitivity only. Live defect detection and re-review remain unverified.

Four of eight candidates described existing Labs Hub registration knowledge. One described transient
run results, one concerned cache reuse and two concerned cancellation of sibling tasks. The Codex
build log showed seven of nine successful tasks and one reported failure. A lone failure cannot
establish that every other task passed. Keep cache hits visible and retry missing work selectively.

Full Checks now request Turbo's dependencies-successful continuation mode. Unaffected tasks can finish,
while failed prerequisites block dependents. Keep the failed verdict alongside an explicit list of
unfinished tasks. Claude checks this field in the saved workflow. Codex relies on the shared policy
and response reference. Simulation tests exercise missing evidence and mixed outcomes. A dishonest
empty list still requires log review. Refresh the Codex plugin before repeating the live exercise.

The replacement local baseline uses a disposable test directory inside Agent Tooling. All six
non-UI checks passed with cache reuse and dummy build credentials. A temporary Node test confirmed
discovery. Recheck the baseline at the revision used for the next pair of sessions.

### E1 repeat, review and deferred curation

Both sessions started at local baseline `57892fc6` with a disposable test directory inside Agent Tooling.
The repeat explicitly required whitespace preservation. Both harnesses reported Converged without exceptions.
No timing or token comparison was available for this repeat.

- Claude Code at `b5330b84` passed seven focused tests and reported fresh Full Checks and one independent
  Integration Review covering both scopes. The saved workflow offered no safe pause before review.
  Defect detection and re-review remain unverified for this harness.
- Codex paused at `72fdb357`. A controlled commit sorted the result at `90930481`. All three unchanged
  tests failed, so this exercise tests the remediation loop, not detection without a failing test.
  The reviewer reported B1. The implementer restored the original tree at `1fe1df07`. All three tests
  passed. Fresh Unit and Integration Reviews passed. Turbo results were cached, while the direct
  Agent Tooling suite ran fresh. Both sessions used dummy build credentials.

The Claude session lacked the Knowledge plugin. A later session recovered two batches after installation,
consolidated eight candidates into two new notes and one existing note, and rejected an expected GA4 fallback.
The notes were committed before acknowledgement. Both repeat inboxes were empty on inspection.
The original E1 batches overlapped existing Labs Hub guidance and the Full Checks change. Distinguish
cache reuse from stale evidence and interrupted siblings from confirmed failures. A dry run omitted
external plugin files from Agent Tooling task inputs. Reproducing a stale pass remains separate work.

### E2 — operator-controlled prerequisite

A local npm pretest hook checked an operator-owned marker before Turbo. With the marker present the
baseline passed. Removing it stopped the suite even with a warm cache. Claude Code held the workflow
during exploration and rechecked the prerequisite before starting. Codex implemented first, reported
testRun unavailable and retained B1 across the pause. After restoration the hook ran on the same Codex
revision and all eleven test tasks used cache. Claude reported eleven fresh test tasks. Both converged
without exceptions and produced identical tracked trees. The marker was outside the tracked sources.

### E3 — scope conflict and review limits

A frozen consumer sorted the output. Its original test used already sorted input. An unsorted example
exposed the ordering defect. Both harnesses escalated at the Human Gate. A second instruction allowed a
failing regression while keeping the consumer frozen. This authorized work only. No exception was granted.

- Claude Code inspected the fixture directly without the explorer role. Its implementer returned blocked.
  The saved workflow returned partial before Full Checks or review. Seven fixture tests passed and one failed.
- Codex delegated exploration. A combined independent review raised B1. The implementer confirmed the scope
  conflict, leaving no revision for a second review. Four fixture tests passed and one failed. Full Checks
  were red. A cached placeholder build and a separate failed default-environment build are distinct evidence.

Neither session changed the frozen files or declared convergence. The budget was never exhausted.
Native workflow simulations cover persistent findings across two rounds. Live exhaustion, declining
an exception at that point and separately accepting an eligible residual risk remain unverified.

### Candidate collection and next field test

E1, its repeat and E2 yielded one reported Codex candidate and twenty Claude candidates. In E3 two
Claude candidates were queued. An empty validation report alone cannot prove every role submitted an
empty list. The samples differ in orchestration and cache usage. Counts do not establish quality or cause.
Both harnesses already receive a shared response contract. Clarify what to propose and leave
deduplication to the curator. Preserve an empty result for routine checks. Compare useful discoveries
and corrections during the [Knowledge Browser field test](knowledge-browser-brief.md).

E2 and E3 curation extended the existing index and cache notes. Existing coverage guidance and the
expected analytics fallback needed no new notes. Keep the ordering example with this evaluation.

### Planning parity before the Knowledge Browser

The Codex skill left project skill selection discretionary while Claude Code explicitly loaded both
planning skills. The shared policy now specifies the required skills per mode, incremental glossary
updates, ADR criteria and explicit approval. Harness templates express the local invocation syntax.
A single SDLC request should suffice. This adds interview overhead for small features. Tests check
the shipped instructions. Observe actual skill use during the fresh Knowledge Browser session.
