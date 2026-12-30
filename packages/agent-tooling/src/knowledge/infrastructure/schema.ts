import { z } from "zod";
import { kinds, relations, states, type Metadata } from "../domain/knowledge-note.ts";

const text = z.string().trim().min(1);
const list = z
    .array(text)
    .refine((values) => new Set(values).size === values.length, "Repeated value")
    .default([]);
const id = z.uuidv7();
export const origin = z.strictObject({ agent: text.optional(), model: text.optional(), harness: text.optional() });
export const metadata: z.ZodType<Metadata> = z.strictObject({
    schemaVersion: z.literal(1),
    id,
    title: text,
    summary: text,
    type: z.enum(kinds),
    status: z.enum(states),
    topics: list,
    appliesTo: list,
    origin: origin.optional(),
    createdAt: z.iso.date().optional(),
    lastVerifiedAt: z.iso.date().optional(),
    relations: z.array(z.strictObject({ type: z.enum(relations), target: id })).default([]),
    sources: z
        .array(z.strictObject({ type: z.enum(["file", "adr", "pull-request", "url"]), reference: text }))
        .default([]),
});

const candidateText = z.string().trim().min(1).max(8192);
export const candidate = z.strictObject({
    observation: candidateText,
    evidence: candidateText,
    origin: origin.optional(),
});
const record = z.object({ knowledgeCandidates: z.array(candidate).optional() });
export const workflowResult = z.object({
    status: z.enum(["partial", "converged", "escalated", "exhausted"]),
    units: z.array(record),
    integration: record.nullable(),
});
