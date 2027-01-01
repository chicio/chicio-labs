import type { Delivery } from "../../../domain/sdlc/delivery.ts";
import type { DeliveryContracts } from "../shared/delivery-response-contracts.ts";
import { renderTemplate } from "../../../domain/models/plugin-artifacts.ts";
import { deliveryPolicies, mutationCommand } from "../shared/delivery-policies.ts";
import { workflowContract } from "./workflow-contract.ts";

export function claudeDelivery(
    sources: { template: string; workflow: string; source: string; policies: readonly string[] },
    delivery: Delivery,
    contracts: DeliveryContracts,
) {
    const directory = "ai-plugins/claude-code/" + delivery.plugin;
    const { template, workflow, source, policies } = sources;
    const qualify = (name: string) => delivery.plugin + ":" + name;
    const limits = Object.fromEntries(Object.entries(delivery.limits).map(([key, value]) => [key, String(value)]));
    const roles = Object.fromEntries(Object.entries(delivery.roles).map(([key, value]) => [key, qualify(value)]));
    const content = renderTemplate(template, {
        ...limits,
        mutationCommand: mutationCommand(delivery),
        ...roles,
        deliveryPolicies: deliveryPolicies(policies, delivery, qualify),
    });
    return [
        workflowContract(workflow, source, delivery, contracts),
        { path: directory + "/skills/sdlc/SKILL.md", content },
    ];
}
