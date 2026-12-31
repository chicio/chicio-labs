import type { Delivery } from "../../../domain/sdlc/delivery.ts";
import type { DeliveryContracts } from "../shared/delivery-contracts.ts";
import { deliveryPolicies } from "../../filesystem/delivery-policies.ts";

export function codexDeliveryBindings(root: string, delivery: Delivery) {
    return new Map([
        [
            delivery.plugin,
            {
                ...delivery.roles,
                parallelUnits: String(delivery.limits.parallelUnits),
                deliveryPolicies: deliveryPolicies(root, delivery, (role) => role),
            },
        ],
    ]);
}

export function codexResponses(delivery: Delivery, contracts: DeliveryContracts) {
    return {
        path: `ai-plugins/codex/${delivery.plugin}/skills/sdlc/references/responses.json`,
        content: JSON.stringify(contracts, null, 2) + "\n",
    };
}
