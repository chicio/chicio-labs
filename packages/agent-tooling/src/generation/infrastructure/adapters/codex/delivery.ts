import type { Delivery } from "../../../domain/sdlc/delivery.ts";
import type { DeliveryContracts } from "../shared/delivery-response-contracts.ts";
import { deliveryPolicies, mutationCommand } from "../shared/delivery-policies.ts";

export function codexDeliveryBindings(policies: readonly string[], delivery: Delivery) {
    return new Map([
        [
            delivery.plugin,
            {
                ...delivery.roles,
                mutationCommand: mutationCommand(delivery),
                parallelUnits: String(delivery.limits.parallelUnits),
                deliveryPolicies: deliveryPolicies(policies, delivery, (role) => role),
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
