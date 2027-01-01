import { readFileSync } from "node:fs";
import { join } from "node:path";

export function readDeliveryPolicies(directory: string) {
    return ["planning", "review", "escalation"].map((name) => readFileSync(join(directory, name + ".md"), "utf8"));
}
