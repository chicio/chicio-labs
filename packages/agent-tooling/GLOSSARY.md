# Agentic Delivery

How code changes to this repository are planned, built and reviewed by agents: the pipeline, its stages, the units of
work it moves through them, and the plugins that ship the agents' tooling.

## Language

### Delivery

**Delivery Policy**:
A rule governing how a change is delivered or which conditions it must satisfy, regardless of who performs the work.
_Avoid_: preference, hint

**Delivery Evidence**:
An observation or record used to assess whether a Delivery Policy was followed.
_Avoid_: proof of compliance

**Converged**:
The change satisfies all applicable delivery requirements without an exception.
_Avoid_: accepted with exceptions

**Accepted with Exceptions**:
An authorized person has explicitly accepted a change with documented unmet requirements.
_Avoid_: converged, all checks passed

**Blocked**:
Delivery cannot proceed until a specific impediment is resolved or a decision is made.
_Avoid_: failed

**Failed**:
An attempted execution ended unsuccessfully without reaching a delivery decision.
_Avoid_: blocked

### Planning

**Permission Request**:
A request to authorize a specific operation in the current environment. It grants no exception to a Delivery Policy.
_Avoid_: Human Escalation, Human Gate

**Human Gate**:
The single planned decision before implementation begins. The person responsible for the change approves the
plan in feature mode or confirms the root cause in fix mode.
_Avoid_: checkpoint, approval step

**Human Escalation**:
An exceptional request for a human decision when delivery cannot proceed autonomously under the agreed rules.
_Avoid_: second Human Gate, additional approval step

**Approved Plan**:
The agreed intent, scope, architectural decisions and acceptance criteria for a change. Revising how the work
is divided preserves approval as long as those commitments remain unchanged.
_Avoid_: spec, design

**Work Unit**:
A slice of the Approved Plan that can be implemented and tested on its own, owning a declared set of files and naming
the Work Units it depends on.
_Avoid_: task, slice, lane, chunk

**Work Unit Graph**:
The current division of an Approved Plan into Work Units and the dependencies between them.
_Avoid_: task list, DAG

**Wave**:
The Work Units whose dependencies are all complete, and so can be implemented at the same time.
_Avoid_: batch, phase

### Checks

**Automated Check**:
A repeatable automated verification whose result provides Delivery Evidence. A Delivery Policy determines
how the result affects acceptance.
_Avoid_: Human Gate

**Check Outcome**:
Passed and Failed describe the result of a completed check. Not Applicable means the change does not require
the check, while Unavailable means a required check could not be completed.
_Avoid_: skipped without a reason

**Unit Checks**:
The fast mechanical checks a single Work Unit must pass: lint, architecture validation, typecheck and unit tests.
_Avoid_: gates, pre-checks

**Full Checks**:
The complete set of required mechanical checks on the combined change, including the build and end-to-end
suite. Their results must apply to the version proposed for delivery.
_Avoid_: CI, the gate suite

### Test Strength

**Surviving Mutant**:
A small deliberate change to a Work Unit's code that leaves every test green: evidence that a behaviour it changed
has no test that would catch a regression.
_Avoid_: live mutant, escaped mutant

**Equivalent Mutant**:
A Surviving Mutant that changes no observable behaviour, so no test could ever fail on it.
_Avoid_: false positive

**Vacuous Test**:
A test that stays green whatever the behaviour it claims to cover does, including one that computes its expected value
with the code under test.
_Avoid_: weak test, meaningless test, self-oracle

### Review

**Independent Review**:
An assessment by a separate reviewer with an independent context and access to the Approved Plan, the change
and its Delivery Evidence. The reviewer forms its own judgement.
_Avoid_: self-review

**Unit Review**:
The Independent Review of a single Work Unit's changes, looping with its implementer until it converges.
_Avoid_: per-task review

**Integration Review**:
The Independent Review of all Work Units' changes combined, looking for what no Unit Review can see: the seams between them.
_Avoid_: final review, global review

### Agents and execution

**Coding Agent**:
An agent that uses a model and tools to carry out a development task in this repository.
_Avoid_: model alone, chatbot

**Agent Harness**:
The software around the model that runs the agent loop, manages context, invokes tools and enforces permissions.
Claude Code and Codex each provide a harness. A single harness can serve several clients.
_Avoid_: model provider, user interface

**Agent Client**:
The interface through which a person or another program interacts with an Agent Harness. The Codex CLI and
desktop app are two clients of the Codex harness.
_Avoid_: model provider, harness when referring to the interface

**Model Provider**:
The service supplying model inference, such as Anthropic or OpenAI. Choosing a model provider and choosing
the harness that executes a task are separate decisions.
_Avoid_: client, harness

**Agent Role**:
A responsibility within a workflow, such as implementing a Work Unit or independently reviewing it.
_Avoid_: model, agent instance

**Agent Definition**:
The instructions and runtime settings used to instantiate an Agent Role. A shared role can produce a Claude
Markdown definition and a Codex TOML definition.
_Avoid_: running agent, session

**Agent Memory**:
Notes a harness retains across invocations of an agent. The harness determines how those notes are stored
and retrieved.
_Avoid_: glossary, current conversation

### Project knowledge

**Shared Knowledge Base**:
The collection of Knowledge Notes that people and agents can consult and maintain across Agent Harnesses.
_Avoid_: Agent Memory, conversation history

**Knowledge Candidate**:
An observation submitted for evaluation regardless of how the work ended. It may lead to a new Knowledge Note, enrich an existing one or be discarded.
_Avoid_: draft note, Agent Memory

**Knowledge Note**:
A self-contained account of a reusable lesson or of how and why a feature works as it does. A Knowledge Note
keeps its identity as it evolves and can refer to other notes and their sources.
_Avoid_: session summary, changelog entry

**Knowledge Note Owner**:
The Lab Project responsible for the behaviour a Knowledge Note describes. Chicio Labs owns notes about
the repository as a whole. Ownership can change without changing the note's identity.
_Avoid_: author, originating agent

**Knowledge Relation**:
A link between Knowledge Notes that expresses a connection, a prerequisite, an extension, a replacement
or a duplicate of a canonical note.
_Avoid_: source citation, shared topic

**Knowledge Applicability**:
The Lab Projects where a Knowledge Note is relevant. The note can apply beyond its owner's scope.
_Avoid_: ownership, duplication

**Knowledge Provenance**:
The origin of a finding, the conditions under which it was observed and the evidence supporting it.
_Avoid_: ownership, conversation history

**Knowledge Retrieval**:
Finding and selecting Knowledge Notes relevant to a question or task. Historical retrieval also considers
knowledge that has been archived or superseded.
_Avoid_: code navigation, Agent Memory

**Knowledge Curation**:
The evaluation of Knowledge Candidates together with existing Knowledge Notes to decide which findings
to retain, combine, connect or discard.
_Avoid_: automatic logging, conversation capture

**Knowledge Curator**:
The Agent Role that evaluates Knowledge Candidates against existing Knowledge Notes and decides what to add,
revise or connect.
_Avoid_: note author, index

**Knowledge Migration Report**:
An account of what happened to each original Agent Memory entry during migration, including which
Knowledge Notes preserve its findings and why any material stayed native or was excluded.
_Avoid_: search index, migration log

### Guidance and distribution

**Shared Instructions**:
Repository guidance intended for all supported harnesses and published in the root `AGENTS.md`.
_Avoid_: Claude instructions, Codex instructions

**Rule**:
Guidance that applies throughout the repository or to files matching a defined scope.
_Avoid_: hook, automated check

**Skill**:
A reusable procedure, together with the instructions and resources an agent needs to follow it.
_Avoid_: agent, plugin

**External Skill**:
A Skill maintained upstream and installed in the repository at a locked revision or content hash.
_Avoid_: generated skill, fork

**Project Skill**:
A Skill maintained in Chicio Labs for its own development or publishing tasks.
_Avoid_: external skill, public plugin

**Generated Artifact**:
A file produced from maintained sources by Agent Tooling, such as a rule copy, agent definition or plugin manifest.
_Avoid_: source template, runtime state

**Marketplace**:
A catalog that identifies available plugins and tells a client where to find them.
_Avoid_: plugin manifest, plugin directory

### Tooling

**Plugin Definition**:
The shared declaration of the agents, skills and resources that belong to a plugin. Each Agent Harness has
an adjacent configuration that determines how Agent Tooling distributes them.
_Avoid_: Marketplace entry, generated manifest

**Project Plugin**:
A plugin from a Chicio Labs Marketplace that only works on this repository.
_Avoid_: local plugin, private plugin

**Public Plugin**:
A plugin from a Chicio Labs Marketplace meant to work in any repository.
_Avoid_: generic package, general-purpose plugin, global plugin

**Mod**:
A plugin whose hooks run inside Claude Code and can draw in its interface, as Claude Code's
[mods](https://claude.dev/blog/getting-started-with-claude-code-mods/) define them. A Mod is a Public Plugin or a
Project Plugin, never a third kind.
_Avoid_: extension, add-on
