export const responsibilities = [
    "exploration",
    "diagnosis",
    "implementation",
    "unitReview",
    "integrationReview",
    "validation",
    "visualReview",
] as const;

export interface Delivery {
    plugin: string;
    roles: Record<(typeof responsibilities)[number], string>;
    limits: { unitRounds: number; integrationRounds: number; parallelUnits: number };
    mutation: { script: string };
    unitChecks: Record<string, string>;
    integrationChecks: Record<string, string>;
    uiChecks: Record<string, string>;
}

export function validateDelivery(delivery: Delivery, agents: readonly string[], scripts: readonly string[]) {
    for (const role of Object.values(delivery.roles)) {
        if (!agents.includes(role)) {
            throw new Error("Unregistered delivery role " + role);
        }
    }
    const ids = new Set<string>();
    for (const group of [delivery.unitChecks, delivery.integrationChecks, delivery.uiChecks]) {
        for (const [id, script] of Object.entries(group)) {
            if (ids.has(id)) {
                throw new Error("Duplicate check " + id);
            }
            if (!scripts.includes(script)) {
                throw new Error("Unknown check command " + script);
            }
            ids.add(id);
        }
    }
    if (!scripts.includes(delivery.mutation.script)) {
        throw new Error("Unknown mutation command " + delivery.mutation.script);
    }
}
