import { readFileSync } from "node:fs";
import { z } from "zod";
import type { Evaluation } from "../application/evaluate.ts";

const cases = z
    .array(
        z.strictObject({
            group: z.string().min(1),
            query: z.string().trim().min(1),
            expected: z.array(z.uuidv7()).min(1),
        }),
    )
    .min(1);

export function evaluationCases(): Evaluation[] {
    const file = new URL("../../../evals/knowledge/retrieval.json", import.meta.url);
    return cases.parse(JSON.parse(readFileSync(file, "utf8")));
}
