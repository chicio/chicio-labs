import { readFileSync } from "node:fs";
import { deliveryPolicies } from "../../src/generation/infrastructure/adapters/shared/delivery-policies.ts";
import { deliveryContracts } from "../../src/generation/infrastructure/adapters/shared/delivery-response-contracts.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { deliverySchema, readDelivery } from "../../src/generation/infrastructure/filesystem/delivery.ts";
import { validateDelivery } from "../../src/generation/domain/sdlc/delivery.ts";

const delivery = readDelivery(resolve(import.meta.dirname, "../../../.."), resolve(import.meta.dirname, "../.."));
const roles = Object.values(delivery.roles);
const scripts = Object.values({ ...delivery.unitChecks, ...delivery.integrationChecks, ...delivery.uiChecks });

test("delivery references real project roles and commands", () => {
    assert.throws(() => validateDelivery(delivery, roles, scripts), /Unknown mutation/);
    assert.throws(() => validateDelivery(delivery, [], scripts), /Unregistered/);
    assert.throws(() => validateDelivery(delivery, roles, []), /Unknown check/);
    assert.throws(
        () => validateDelivery({ ...delivery, uiChecks: delivery.unitChecks }, roles, scripts),
        /Duplicate check/,
    );
});

test("reject incomplete roles, invalid limits and shell expressions", () => {
    assert.throws(() => deliverySchema.parse({ ...delivery, roles: {} }));
    assert.throws(() => deliverySchema.parse({ ...delivery, limits: { ...delivery.limits, unitRounds: 0 } }));
    assert.throws(() => deliverySchema.parse({ ...delivery, unitChecks: { lint: "lint && echo" } }));
});

test("policy text and response contracts track configured roles, rounds and check IDs", () => {
    const changed = {
        ...delivery,
        mutation: { script: "mutate" },
        roles: { ...delivery.roles, unitReview: "peer" },
        limits: { ...delivery.limits, unitRounds: 4 },
        unitChecks: { compile: "compile" },
    };
    const text = deliveryPolicies(["{{unitReview}} {{unitRounds}} Unit Review"], changed, (role) => "project:" + role);
    assert.ok(text.includes("project:peer"));
    assert.match(text, /4 Unit Review/);
    assert.match(text, /npm run compile/);
    assert.doesNotMatch(text, /\{\{/);
    const contracts = deliveryContracts(changed, { type: "array" });
    assert.match(contracts.implementation.properties.mutation.description, /npm run mutate -- --changed/);
    assert.deepEqual(contracts.implementation.properties.unitChecks.required, ["compile"]);
    assert.ok(contracts.validation.properties.checks.required.includes("compile"));
    for (const contract of Object.values(contracts)) {
        assert.ok(contract.required.includes("knowledgeCandidates"));
        for (const field of contract.required) {
            assert.ok(Object.hasOwn(contract.properties, field), field);
        }
    }
});

test("the Codex skill resolves all bindings and ships with response references", () => {
    const directory = resolve(import.meta.dirname, "../../../../ai-plugins/codex/chicio-labs-sdlc/skills/sdlc");
    const skill = readFileSync(resolve(directory, "SKILL.md"), "utf8");
    assert.doesNotMatch(skill, /\{\{|chicio-labs-sdlc:|sdlc-spike|Workflow\(/);
    assert.ok(skill.includes("./references/responses.json"));
    for (const role of roles) {
        assert.ok(skill.includes(role), role);
    }
    const contracts = JSON.parse(readFileSync(resolve(directory, "references/responses.json"), "utf8"));
    assert.deepEqual(Object.keys(contracts), ["implementation", "fix", "review", "validation", "visualReview"]);
});
