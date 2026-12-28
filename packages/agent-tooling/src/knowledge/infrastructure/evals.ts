import type { Evaluation } from "../application/evaluate.ts";

const examples = [
    [
        "chicio-labs-sdlc-code-reviewer/e2e-launch-timeout-flake.md",
        "browserType.launch Timeout",
        "Chromium fails to start during parallel E2E tests",
        "Perché i test Playwright falliscono in parallelo?",
    ],
    [
        "chicio-labs-sdlc-code-reviewer/recharts-legend-text-color.md",
        "Recharts legend text color",
        "Chart label color incorrect on dark background",
        "Come cambio il colore della legenda del grafico?",
    ],
    [
        "chicio-labs-sdlc-implementer/arch_image_colocation.md",
        "Media co-location",
        "Copy post assets into the public directory at build time",
        "Dove salvo le immagini degli articoli?",
    ],
    [
        "website-content-writer/reference_mermaid_support.md",
        "Mermaid diagram support in Posts",
        "Embed a flowchart in an article without importing components",
        "Come inserire un diagramma Mermaid in un articolo?",
    ],
    [
        "chicio-labs-sdlc-bug-investigator/shallow-clone-history.md",
        "shallow clone history",
        "Missing commits in a truncated checkout",
        "Perché Git non trova i commit precedenti?",
    ],
    [
        "chicio-labs-sdlc-implementer/feature_mermaid_diagrams.md",
        "Mermaid Diagrams in MDX",
        "Rendering diagrams in MDX content",
        "Come funziona il rendering Mermaid in MDX?",
    ],
];

export function evaluationCases(): Evaluation[] {
    return examples.flatMap(([id, ...queries]) =>
        queries.map((query, i) => ({ query, expected: [id], group: ["literal", "paraphrase", "italian"][i] })),
    );
}
