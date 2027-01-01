import type { Artifact } from "../../../domain/models/artifact.ts";
import type { Delivery } from "../../../domain/sdlc/delivery.ts";
import type { DeliveryContracts } from "../shared/delivery-response-contracts.ts";

const start = "// BEGIN generated delivery contracts";
const end = "// END generated delivery contracts";

export function workflowContract(
    path: string,
    source: string,
    delivery: Delivery,
    contracts: DeliveryContracts,
): Artifact {
    const [before, region, ...extra] = source.split(start);
    const parts = source.split(end);
    if (!region?.includes(end) || extra.length || parts.length !== 2) {
        throw new Error("Expected one delivery contract region in " + path);
    }
    const declarations = {
        DELIVERY: delivery,
        IMPLEMENT_SCHEMA: contracts.implementation,
        FIX_SCHEMA: contracts.fix,
        REVIEW_SCHEMA: contracts.review,
        GATE_SCHEMA: contracts.validation,
        SENTINEL_SCHEMA: contracts.visualReview,
    };
    const generated = Object.entries(declarations).map(
        ([name, value]) => "const " + name + " = " + JSON.stringify(value, null, 4),
    );
    return { path, content: before + [start, ...generated, end].join("\n") + parts[1] };
}
