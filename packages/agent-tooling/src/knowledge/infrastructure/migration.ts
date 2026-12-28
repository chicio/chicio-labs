import { readFileSync } from "node:fs";
import { z } from "zod";
const row = z.object({
    source: z.string(),
    hash: z.string(),
    indexed: z.boolean(),
    frontmatter: z.boolean(),
    reason: z.string().optional(),
});
const entry = z.discriminatedUnion("outcome", [
    row.extend({ outcome: z.literal("native"), reason: z.string().min(1) }),
    row.extend({
        outcome: z.enum(["active", "archived", "stale", "duplicate"]),
        owner: z.string(),
        target: z.uuidv7(),
        type: z.string(),
        topics: z.array(z.string()).optional(),
        "applies-to": z.array(z.string()).optional(),
        relations: z.array(z.object({ type: z.string(), target: z.string() })).optional(),
        summary: z.string().optional(),
    }),
]);

export function migrationPlan() {
    return z
        .array(entry)
        .parse(JSON.parse(readFileSync(new URL("../../../docs/knowledge-migration.json", import.meta.url), "utf8")));
}
