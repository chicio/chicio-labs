# Separate deterministic knowledge management from agent judgement

Agents submit Knowledge Candidates to their caller. A Knowledge Curator evaluates a batch against related notes.
The Knowledge Management module validates proposed changes and persists them. The harness supplies the model.
The module can run in CI without model credentials.

Direct writes by parallel reviewers risk conflicting notes and break their write restrictions. A local recoverable
inbox allows delayed curation when a session stops. Pending candidates do not block delivery, but committed invalid
notes fail validation. Review accepted notes in a dedicated commit alongside the change when possible.

Generation and knowledge have independent composition roots. Each domain depends only on itself. The application
coordinates ports and adapters supply storage, discovery and search. Keep npm conventions in the workspace adapter.
Extract a library only if another consumer needs it.
