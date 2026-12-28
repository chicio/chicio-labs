# Keep project knowledge beside its owner

[ADR-0010](../../../../docs/adr/0010-provider-agnostic-agent-tooling.md) separates project lessons from harness behaviour.
Keep each Knowledge Note in Git under the owning workspace's docs/knowledge directory, or the root equivalent for
repository-wide lessons. One stable ID follows it across moves. Other projects can discover the note through
applicability and relations without copying it. The generator must never write to these directories.

A single central folder would simplify discovery but separate notes from their owners. Workspace discovery and
a rebuildable local index give people and agents a unified view while preserving local documentation.
Glossaries, ADRs and rules remain authoritative. Notes record experience, including feature rationale and failed attempts.

Before retiring legacy notes, reconcile every original file in a Knowledge Migration Report and exercise retrieval
on both harnesses. Keep native memory directories and restrict future native entries to harness behaviour.
