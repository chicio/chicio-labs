import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Delivery } from "../../../domain/sdlc/delivery.ts";
import type { DeliveryContracts } from "../shared/delivery-contracts.ts";
import { renderTemplate } from "../../../domain/models/plugin-artifacts.ts";
import { deliveryPolicies } from "../../filesystem/delivery-policies.ts";
import { workflowContract } from "./workflow-contract.ts";

export function claudeDelivery(root: string, delivery: Delivery, contracts: DeliveryContracts) {
    const directory = "ai-plugins/claude-code/" + delivery.plugin;
    const workflow = directory + "/workflows/workflow.js";
    const template = readFileSync(
        join(root, "packages/agent-tooling/providers/claude-code/sdlc/SKILL.template.md"),
        "utf8",
    );
    const qualify = (name: string) => delivery.plugin + ":" + name;
    const limits = Object.fromEntries(Object.entries(delivery.limits).map(([key, value]) => [key, String(value)]));
    const roles = Object.fromEntries(Object.entries(delivery.roles).map(([key, value]) => [key, qualify(value)]));
    const content = renderTemplate(template, {
        ...limits,
        ...roles,
        deliveryPolicies: deliveryPolicies(root, delivery, qualify),
    });
    return [
        workflowContract(workflow, readFileSync(join(root, workflow), "utf8"), delivery, contracts),
        { path: directory + "/skills/sdlc/SKILL.md", content },
    ];
}
