import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { readDelivery } from "../../src/generation/infrastructure/filesystem/delivery.ts";

const root = resolve(import.meta.dirname, "../../../..");
const delivery = readDelivery(root, resolve(import.meta.dirname, "../.."));
const claude = resolve(root, "ai-plugins/claude-code", delivery.plugin);
const codex = resolve(root, "ai-plugins/codex", delivery.plugin);

test("the native workflow and Codex reference ship the same five response contracts", () => {
    const source = readFileSync(resolve(claude, "workflows/workflow.js"), "utf8");
    const code = source.slice(
        source.indexOf("const DELIVERY ="),
        source.indexOf("// END generated delivery contracts"),
    );
    const snapshot = runInNewContext(
        code +
            `\n;JSON.stringify({delivery:DELIVERY,contracts:{
        implementation: IMPLEMENT_SCHEMA,fix: FIX_SCHEMA,review: REVIEW_SCHEMA,
        validation: GATE_SCHEMA, visualReview: SENTINEL_SCHEMA
    }})`,
        {},
        { timeout: 1000 },
    );
    const reference = JSON.parse(readFileSync(resolve(codex, "skills/sdlc/references/responses.json"), "utf8"));
    assert.deepEqual(JSON.parse(snapshot), { delivery, contracts: reference });
    assert.deepEqual(
        reference.validation.properties.checks.required,
        Object.keys({ ...delivery.unitChecks, ...delivery.integrationChecks, ...delivery.uiChecks }),
    );
});

test("both harnesses receive the same policies, qualified for local roles", () => {
    const skill = (dir: string) => readFileSync(resolve(dir, "skills/sdlc/SKILL.md"), "utf8");
    const policy = (text: string) => {
        const start = text.indexOf("### Planning and permissions");
        const end = text.indexOf("\n## ", start);
        assert.ok(start >= 0 && end > start);
        return text.slice(start, end).trim();
    };
    const native = skill(claude);
    const generated = skill(codex);
    assert.equal(policy(native).replaceAll(delivery.plugin + ":", ""), policy(generated));
    for (const text of [native, generated]) {
        assert.doesNotMatch(text, /\{\{|enqueue-workflow|sdlc-spike/);
        for (const command of Object.values({
            ...delivery.unitChecks,
            ...delivery.integrationChecks,
            ...delivery.uiChecks,
        })) {
            assert.ok(text.includes("npm run " + command), command);
        }
    }
    assert.ok(native.includes("chicio-labs-sdlc:workflow"));
    assert.ok(native.includes("resumeFromRunId"));
    assert.ok(generated.includes("knowledge -- collect"));
    assert.ok(generated.includes("Human Gate"));
});

test("both harnesses tell the implementation and validation roles which commands to run", () => {
    for (const role of [delivery.roles.implementation, delivery.roles.validation]) {
        const prompts = [resolve(claude, "agents", role + ".md"), resolve(root, ".codex/agents", role + ".toml")];
        for (const file of prompts) {
            const text = readFileSync(file, "utf8");
            assert.doesNotMatch(text, /\{\{(?:checkReport|unitCommands|integrationCommands|uiCommands)\}\}/);
            for (const command of Object.values({
                ...delivery.unitChecks,
                ...delivery.integrationChecks,
                ...delivery.uiChecks,
            })) {
                assert.ok(text.includes("npm run " + command), file + " missing " + command);
            }
        }
    }
});

test("mutation evidence follows the project script across skills, agents and Claude permissions", () => {
    const command = "npm run " + delivery.mutation.script;
    for (const directory of [claude, codex]) {
        assert.ok(readFileSync(resolve(directory, "skills/sdlc/SKILL.md"), "utf8").includes(command + " -- --changed"));
    }
    for (const role of [delivery.roles.implementation, delivery.roles.unitReview]) {
        for (const path of [resolve(claude, "agents", role + ".md"), resolve(root, ".codex/agents", role + ".toml")]) {
            assert.ok(readFileSync(path, "utf8").includes(command), path);
        }
    }
    const reviewer = readFileSync(resolve(claude, "agents", delivery.roles.unitReview + ".md"), "utf8");
    assert.ok(reviewer.includes("Bash(" + command + ":*)"));
});

test("both harnesses require a task inventory before treating Full Checks as complete", () => {
    const reference = JSON.parse(readFileSync(resolve(codex, "skills/sdlc/references/responses.json"), "utf8"));
    assert.ok(reference.validation.required.includes("incompleteTasks"));
    for (const file of [
        resolve(claude, "agents", delivery.roles.validation + ".md"),
        resolve(root, ".codex/agents", delivery.roles.validation + ".toml"),
    ]) {
        const text = readFileSync(file, "utf8");
        assert.match(text, /--continue=dependencies-successful/);
        assert.match(text, /incompleteTasks/);
    }
    for (const dir of [claude, codex]) {
        const skill = readFileSync(resolve(dir, "skills/sdlc/SKILL.md"), "utf8");
        assert.match(skill, /incompleteTasks/);
        assert.match(skill, /Plan approval alone does not grant an exception/);
    }
});

test("planning selects the required skills in each mode before implementation", () => {
    const skill = (dir: string) => readFileSync(resolve(dir, "skills/sdlc/SKILL.md"), "utf8");
    const native = skill(claude);
    const generated = skill(codex);
    for (const text of [native, generated]) {
        assert.match(text, /Features require both `grilling` and `domain-modeling`/);
        assert.match(text, /Fixes require `domain-modeling`/);
        assert.ok(text.includes("GLOSSARY-MAP.md") && text.includes("GLOSSARY.md"));
        assert.ok(text.includes("Offer an ADR only") && text.includes("docs/adr/"));
        assert.ok(text.includes("Stop for explicit approval before implementation"));
    }
    const discovery = generated.slice(generated.indexOf("## 1. Intake"), generated.indexOf("## 2. Implement"));
    assert.match(discovery, /Feature mode:.*\$grilling.*\$domain-modeling/);
    assert.match(discovery, /Fix mode:.*\$domain-modeling/);
    assert.match(native, /Invoke the Skill tool twice, for .*grilling.*domain-modeling/);
    assert.match(native, /root-cause report\. Invoke .*domain-modeling.*Skill tool/);
});
