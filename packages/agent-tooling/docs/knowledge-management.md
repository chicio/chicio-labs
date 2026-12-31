# Knowledge Management

Target architecture for K1–K9. K1 isolates generation. The following layers introduce storage, retrieval,
evaluation, curation and migration. Blue shows lexical search, green shows the planned retrieval path and purple
shows relations. The index is disposable. Only reviewed Markdown is durable.

## Retrieval

```mermaid
flowchart TD
    TASK["User request / Work Unit"] --> QUERY["Knowledge Query"]
    QUERY --> TEXT[Search terms]
    QUERY --> CTX[Project and role]
    QUERY --> FILES[Relevant files]
    subgraph INDEXING["Indexing"]
        NOTES[(Markdown Notes)]
        PARSE[Parse and validate]
        TOKEN[Tokenization]
        INDEX[BM25 Inverted Index]
        META[Metadata Index]
        GRAPH[Knowledge Graph]
        NOTES --> PARSE
        PARSE --> TOKEN
        TOKEN --> INDEX
        PARSE --> META
        PARSE --> GRAPH
    end
    TEXT --> BM25[BM25 Retrieval]
    INDEX --> BM25
    BM25 --> RANK[Contextual Ranking]
    CTX --> RANK
    FILES --> RANK
    META --> RANK
    RANK --> CANON[Canonical Resolution]
    GRAPH --> CANON
    CANON --> DUP[Resolve duplicates]
    DUP --> SUPER[Resolve superseded notes]
    SUPER --> FILTER[Filter lifecycle states]
    FILTER --> TOP[Top 5 summaries]
    TOP --> SELECT{Agent selection}
    SELECT -->|Relevant| FULL[Read full notes]
    SELECT -->|Insufficient| REFINE[Refine query]
    REFINE --> QUERY
    FULL --> EXPLORE[Explore relations]
    GRAPH --> EXPLORE
    EXPLORE --> DEP[Prerequisites]
    EXPLORE --> EXT[Extensions]
    EXPLORE --> RELATED[Related knowledge]
    DEP --> CONTEXT[Relevant Agent Context]
    EXT --> CONTEXT
    RELATED --> CONTEXT
    FULL --> CONTEXT
    CONTEXT --> ACTION[Agent execution]
    classDef search fill:#dbeafe,stroke:#2563eb,color:#172554
    classDef relationsStyle fill:#ede9fe,stroke:#7c3aed,color:#4c1d95
    classDef result fill:#dcfce7,stroke:#16a34a,color:#14532d
    class BM25,INDEX,TOKEN,RANK search
    class GRAPH,CANON,DUP,SUPER,EXPLORE,DEP,EXT,RELATED relationsStyle
    class TOP,FULL,CONTEXT,ACTION result
```

Search returns five summaries initially. Resolve duplicate and replacement chains before selecting results.
Suggest prerequisites, extensions and related notes one hop away. Keep archived notes for historical searches.
Calibrate these defaults against existing notes, including queries in Italian and English.

## Delivery

The main thread hands relevant IDs to subagents. Reviewers retrieve evidence independently. Collect findings
from successful and partial workflows, standalone investigations and editorial work. The Curator can discard,
link, update or create notes. Local pending material must never ship with generated plugins.

After migration, validate transfer in fresh sessions in both directions. Keep the Claude Dynamic Workflow native.

## Storage

Run `npm run --silent knowledge -- validate`, `read <id>` or `related <id>` from the root. Commands return JSON.
For `create`, pipe a JSON object with owner (npm name or root), title, summary, type and body through stdin.
Use `update` with the complete object returned by read. IDs use UUIDv7. Move files manually to change ownership.
Keep one Markdown file per note directly under docs/knowledge. Review all material for public disclosure.

Run `npm run --silent knowledge -- search "launch timeout" --owner website --role code-reviewer`.
Use `--file <path>`, `--limit <n>` or `--history` for context. Scores expose their components.
The local index stores tokens, is disposable and must stay outside Git.

## Evaluation and maintenance

`npm run --silent knowledge -- eval` measures live top-five retrieval using the 18 queries originally
labelled against Claude project memory. See the [migration report](knowledge-migration-report.md) for the
source-to-ID map. Reproduce the legacy baseline at the K8 commit. `maintenance` lists stale or changed
references for human or Curator review. `posts` derives the Writer inventory from current Post frontmatter.

## Candidate collection and recovery

The main thread submits Knowledge Candidates in the worktree where it will recover them. Collection
is independent of the activity's outcome. For retryable delivery from any source, pipe a JSON array
to `npm run --silent knowledge -- collect`. Each candidate requires `observation` and `evidence`.
Optional `origin` can include `agent`, `model` and `harness`.

```sh
printf '%s' '[{"observation":"The check stopped early","evidence":"Missing fixture in test output"}]' |
    npm run --silent knowledge -- collect
```

For SDLC, pipe the complete workflow result to `npm run --silent knowledge -- enqueue-workflow`
before routing the verdict. The adapter extracts `knowledgeCandidates` from each entry in `units`
and from `integration` when present. The result must include a `units` array and an `integration`
object or `null`. Only the candidates reach the inbox. The adapter ignores status, including new
outcomes. Submit the result once and retry the same input if delivery fails.

Both paths validate the full batch before writing. Empty arrays create no batch. The same set of
normalized candidates, including origin, shares a pending ID across both commands regardless of order
or duplicates. Acknowledgement removes the contents and keeps an empty local receipt until cache
cleanup. A changed set gets a new ID. Review overlaps during curation.

For independent standalone submissions, pipe a nonempty array to `npm run --silent knowledge -- enqueue`.
Each invocation creates a new UUID even for identical input. Use `pending` to recover interrupted batches.
Only run `acknowledge <batch-id>` after successful handling. See AGENTS.md for delegation, permissions
and commit guidance. Do not remove a worktree with pending items.

## BM25 and contextual ranking

For each distinct matching query term, let N be the note count, df the number of matching notes,
tf its frequency in this note, dl the indexed token count and avgdl the mean token count.
We sum the following contributions using the [Lucene IDF variant](https://lucene.apache.org/core/9_12_1/core/org/apache/lucene/search/similarities/BM25Similarity.html).

```text
idf = ln(1 + (N - df + 0.5) / (df + 0.5))
score = idf × tf × (k1 + 1) / (tf + k1 × (1 - b + b × dl / avgdl))
```

k1 (1.2) controls frequency saturation. b (0.75) adjusts for length. Title tokens count twice when building
the index. Context bonuses and stale penalties are separate local policies. The composition root maps an
optional role to preferred note kinds. Unknown roles receive no bonus. The JSON property for additional
owners is `appliesTo`. Missing or unreadable cache files fall back to rebuilding in memory.

Live labels in [retrieval.json](../evals/knowledge/retrieval.json) reference note IDs directly.
Changing the historical migration report cannot retarget an evaluation.

### Response contracts

The [Dynamic Workflow](https://code.claude.com/docs/en/workflows) passes a schema on implementation,
fix, review, gate and sentinel calls. Each requires `knowledgeCandidates`, including `[]` for no findings.
The workflow supplies origin. The aggregate importer still accepts records without findings from
failed or skipped units. Zod trims strings and rejects blank text at ingestion.

Edit the candidate validator in `src/knowledge/infrastructure/schema.ts` and the response projection
in `src/knowledge/infrastructure/candidate-response.ts`. Run `npm run agents:generate` and
`npm run agents:check`. Preserve the two generated schema markers in the Claude Code workflow.
Standalone reports receive an example, with no runtime guarantee. The main thread checks the
Bug Investigator report before the Human Gate and queues any findings once via standalone enqueue.
