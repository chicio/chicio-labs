# Knowledge Browser 3D

## Product question

Can a developer rediscover why a decision was made, see which projects it affects and follow the
evidence without knowing the right search terms in advance?

Build a memorable, futuristic way to explore the Shared Knowledge Base in Chicio Labs. Treat each
Knowledge Note as a memory. Make the three-dimensional space useful for orientation and discovery.
A developer should leave with a specific answer, a source and a path back to the starting point.

During grilling, ask the owner which ideas from [Fabrizio Duroni’s thesis](https://www.fabrizioduroni.it/tesi-fabrizio-duroni-770157.pdf)
should inform the computer graphics exploration. Confirm the relevant sections and their intended
effect with the owner before choosing techniques or a renderer.

## A first journey to explore

Start from an actual troubleshooting question such as “Why does a new worktree show paths from a
different checkout?” Search for a clue, focus on a note and read its evidence. Reveal the nearby
context, follow a relationship to another note, then return to the original view with focus intact.
If this note has no explicit neighbors, show that honestly. Try a second journey starting from a
project with no query. Include a disconnected note and an archived note in the design exercise.

## Grounding

- Read the Agentic Delivery glossary, ADRs 0004–0006 and [Knowledge Management](knowledge-management.md).
  Inspect actual discovery, validation, BM25 ranking, relation direction and status semantics.
  The reviewed Markdown notes are canonical. Keep derived indexes disposable.
- Use real IDs and distinguish explicit edges from suggested connections. Explain any spatial grouping.
  Avoid implying that nearby notes share a recorded relationship. Test with the current corpus.
- Keep inbox batches, transcripts, credentials, native agent memory and local paths out of public artifacts.
  Decide what is safe to expose before choosing a deployment target. Prototype locally first.
- Respect the existing hexagonal boundaries and dependency direction. Keep rendering and browser APIs
  outside the knowledge domain. Explore reuse before adding a new API or graph store.

## Decisions for grilling

1. Who explores it first? Is this a local developer tool, a Labs Hub experience or a separately published
   Lab Project? What content and source links are appropriate for each audience?
2. Which questions require 3D? Sketch a readable overview and a focused reading state. Explore depth,
   light, typography and camera movement. How do we avoid occlusion, disorientation and distracting motion?
3. What determines position, edge meaning, neighborhoods and history? Compare the actual density of
   explicit links with search results. How should disconnected notes and stale sources appear?
4. Compare TypeGPU, Three.js and any justified alternative on the same small scene. Evaluate picking,
   text clarity, camera controls, website compatibility, fallback behavior, performance and maintenance.
   The renderer and placement in the monorepo remain open.
5. Define keyboard navigation, reduced motion, touch, accessible reading and a path for unsupported GPUs.
   Agree on target devices and measurable interaction budgets before implementation.

## First milestone

Agree on the vocabulary and a small set of user journeys. Bring visual alternatives and trade-offs to
the owner. After approval, prototype one end-to-end journey with real notes and inspect it in a browser.
Validate navigation, provenance, backtracking and readability. Separate deterministic data and interaction
tests from visual review. Record design decisions and evidence for the eventual engineering article.

This is the first field test of the shared SDLC on a substantial feature in a fresh Codex session.
Use the installed project skills and independent roles. Preserve evidence of retrieval, review,
remediation, validation and curation. Keep exploration separate from implementation approval.
