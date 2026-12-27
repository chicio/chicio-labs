import { z } from "zod";

export const bindings = z.record(z.string().regex(/^[a-zA-Z][\w-]*$/), z.string()).default({});

export const agentsOnly = z.strictObject({ mode: z.literal("agents-only"), bindings });
