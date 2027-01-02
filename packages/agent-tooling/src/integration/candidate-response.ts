import { z } from "zod";
import { candidate } from "../knowledge/infrastructure/schema.ts";

const finding = candidate.omit({ origin: true });
const example = finding.parse({ observation: "Observed behavior", evidence: "File or test supporting it" });
const { type, items } = z.toJSONSchema(z.array(finding));

export const candidateResponse = {
    schema: {
        type,
        items,
        description: "Sanitized durable findings. Return [] when there are none. Never include secrets or transcripts.",
    },
    instructions: [
        "Propose evidence-backed tooling surprises, reproducible negative results, coverage gaps or corrections to existing notes.",
        "Include the conditions and evidence. Leave deduplication to the curator. Omit routine run summaries.",
        "Include this field in your response when the requested format allows it:",
        "`" + JSON.stringify({ knowledgeCandidates: [example] }) + "`.",
        "Use nonblank strings of at most " +
            finding.shape.observation.maxLength +
            ' characters each. Omit origin. Return `{"knowledgeCandidates":[]}` for no findings.',
        "For a free-form report append the JSON object. If a stricter format excludes it, report findings only as permitted.",
    ].join("\n"),
};
