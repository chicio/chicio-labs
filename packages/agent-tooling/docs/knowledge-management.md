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

## Legacy probe

Before migration run `npm run --silent knowledge -- inventory` and `npm run --silent knowledge -- eval`.
The first lists hashes and coverage gaps. The second reports rank per query, top-five recall, truncated MRR,
response length and batch time without a model call. Use `legacy-search <terms>` and `legacy-read <source>`
only for the controlled migration experiment with project notes. Never ingest personal account memories.
