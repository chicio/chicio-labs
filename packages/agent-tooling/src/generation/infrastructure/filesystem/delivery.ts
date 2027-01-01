import { readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { responsibilities, validateDelivery, type Delivery } from "../../domain/sdlc/delivery.ts";

const slug = z.string().regex(/^[a-z][a-z0-9-]*$/);
const limit = z.number().int().positive();
const script = z.string().regex(/^[a-z][a-z0-9:-]*$/);
const checks = z
    .record(z.string().regex(/^[a-z][a-zA-Z0-9]*$/), script)
    .refine((group) => Object.keys(group).length > 0);
export const deliverySchema = z.strictObject({
    plugin: slug,
    roles: z.record(z.enum(responsibilities), slug),
    limits: z.strictObject({ unitRounds: limit, integrationRounds: limit, parallelUnits: limit }),
    mutation: z.strictObject({ script }),
    unitChecks: checks,
    integrationChecks: checks,
    uiChecks: checks,
});

export function readDelivery(root: string, base: string): Delivery {
    const delivery = deliverySchema.parse(JSON.parse(readFileSync(join(base, "sdlc/configuration.json"), "utf8")));
    const plugin = JSON.parse(readFileSync(join(base, "plugins", delivery.plugin, "plugin.json"), "utf8"));
    const manifest = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
    validateDelivery(delivery, plugin.agents, Object.keys(manifest.scripts));
    return delivery;
}
