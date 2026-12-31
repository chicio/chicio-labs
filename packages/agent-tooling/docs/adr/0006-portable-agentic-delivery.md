# Share delivery policies and preserve native execution

Generation owns the description of delivery. Each Agent Harness runs it with its own tools.
Equivalence means satisfying the same Delivery Policies and producing comparable Delivery Evidence.
Different Work Unit Graphs, scheduling and token costs are expected.

Claude Code keeps the saved Dynamic Workflow, including isolated Waves and native replay
([parallel work](0001-parallel-work-units-in-a-workflow.md)). Generate contracts and settings inside
marked regions and keep execution code editable in place. Codex uses a Skill and independent agents.
The first Codex trial reached review but needed external checks and publication. A prompt alone cannot
guarantee execution. Test generated artifacts mechanically and observe live runs separately.
A universal runtime would duplicate scheduling, permissions and recovery before we know which gaps matter.

Project configuration assigns roles and check commands. Harness adapters package shared guidance
and agent definitions for distribution ([plugins](0002-claude-tooling-ships-as-plugins.md)).
Check outcomes must describe the delivered revision. An exception is explicit and visible in the PR.
Mutation results remain [review evidence](0003-mutation-testing-is-review-input.md).

Project knowledge outlives executions and regenerated files. Keep [shared notes](0004-shared-knowledge.md)
separate from native memory about harness behavior. Producers extract candidate arrays even from failed
runs. The inbox validates and deduplicates retryable submissions without knowing their source format.
Judgement remains with the [Curator](0005-knowledge-curation.md). Generation and Knowledge meet only
at the composition boundary. Neither owns an execution engine or a shared database of pipeline state.
