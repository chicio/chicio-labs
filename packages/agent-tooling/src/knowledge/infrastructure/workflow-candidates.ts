import { z } from "zod";

const record = z.object({ knowledgeCandidates: z.array(z.unknown()).optional() });
const workflow = z.object({ units: z.array(record), integration: record.nullable() });

export function workflowCandidates(input: unknown) {
    const { units, integration } = workflow.parse(input);
    return [...units, integration].flatMap((stage) => stage?.knowledgeCandidates ?? []);
}
