import { test } from "node:test";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { deliverySchema, readDelivery } from "../../src/generation/infrastructure/filesystem/delivery.ts";
import { validateDelivery } from "../../src/generation/domain/sdlc/delivery.ts";

const delivery = readDelivery(resolve(import.meta.dirname, "../../../.."));
const roles = Object.values(delivery.roles);
const scripts = Object.values({ ...delivery.unitChecks, ...delivery.integrationChecks, ...delivery.uiChecks });

test("delivery references real project roles and commands", () => {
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
