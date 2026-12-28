# Agentic Delivery

How code changes to this repository are planned, built and reviewed by agents: the pipeline, its stages, the units of
work it moves through them, and the plugins that ship the agents' tooling.

## Language

### Planning

**Human Gate**:
The single point in a pipeline run where Fabrizio decides: approving the plan in feature mode, or confirming the root
cause in fix mode.
_Avoid_: checkpoint, approval step

**Approved Plan**:
The plan Fabrizio accepted at the Human Gate, including its Work Unit Graph; nothing after the gate reopens it.
_Avoid_: spec, design

**Work Unit**:
A slice of the Approved Plan that can be implemented and tested on its own, owning a declared set of files and naming
the Work Units it depends on.
_Avoid_: task, slice, lane, chunk

**Work Unit Graph**:
The Work Units of an Approved Plan together with their dependencies.
_Avoid_: task list, DAG

**Wave**:
The Work Units whose dependencies are all complete, and so can be implemented at the same time.
_Avoid_: batch, phase

### Checks

**Unit Checks**:
The fast mechanical checks a single Work Unit must pass: lint, architecture validation, typecheck and unit tests.
_Avoid_: gates, pre-checks

**Full Checks**:
Every mechanical check, including the build and the end-to-end suite, run once on all Work Units combined.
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

**Unit Review**:
The review of a single Work Unit's changes, looping with its implementer until it converges.
_Avoid_: per-task review

**Integration Review**:
The review of all Work Units' changes combined, looking for what no Unit Review can see: the seams between them.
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
