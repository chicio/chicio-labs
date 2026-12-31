import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderTemplate } from "../../domain/models/plugin-artifacts.ts";
import type { Delivery } from "../../domain/sdlc/delivery.ts";

function commands(checks: Record<string, string>) {
    return Object.values(checks)
        .map((command) => "`npm run " + command + "`")
        .join(", ");
}

export function deliveryPolicies(root: string, delivery: Delivery, qualify: (role: string) => string) {
    const roles = Object.fromEntries(Object.entries(delivery.roles).map(([key, role]) => [key, qualify(role)]));
    const bindings = {
        ...roles,
        unitRounds: String(delivery.limits.unitRounds),
        integrationRounds: String(delivery.limits.integrationRounds),
    };
    const policies = ["planning", "review", "escalation"].map((name) => {
        const template = readFileSync(join(root, "packages/agent-tooling/sdlc/policies", name + ".md"), "utf8");
        return renderTemplate(template, bindings).trim();
    });
    policies.push(
        [
            "### Required commands",
            "",
            "- Unit Checks include " + commands(delivery.unitChecks) + ".",
            "- Full Checks include Unit Checks plus " + commands(delivery.integrationChecks) + ".",
            "- For changes to UI, routes or flows also run " + commands(delivery.uiChecks) + ".",
        ].join("\n"),
    );
    return policies.join("\n\n");
}

export function checkBindings(delivery: Delivery) {
    const all = { ...delivery.unitChecks, ...delivery.integrationChecks, ...delivery.uiChecks };
    const report = Object.keys(all).map(
        (key) =>
            "- " +
            key +
            ": pass | fail | unavailable" +
            (Object.hasOwn(delivery.uiChecks, key) ? " | skipped (not applicable)" : ""),
    );
    return {
        unitCommands: commands(delivery.unitChecks),
        integrationCommands: commands(delivery.integrationChecks),
        uiCommands: commands(delivery.uiChecks),
        checkReport: report.join("\n"),
    };
}
