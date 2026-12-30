import { candidateResponse } from "../../src/knowledge/infrastructure/candidate-response.ts";
import { plan } from "./plugin-fixture.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { readFileSync } from "node:fs";
import { parse } from "smol-toml";
import { definitions } from "../../src/generation/infrastructure/filesystem/definitions.ts";
import { codeGraphConfig } from "../../src/generation/infrastructure/adapters/codex/codegraph-config.ts";
import { bindInstructions } from "../../src/generation/domain/models/agent.ts";

const root = join(import.meta.dirname, "../../../..");

test("all eight roles preserve Claude names and produce independently parseable Codex definitions", () => {
    const { outputs } = plan(root);
    const { agents } = definitions(root);
    assert.deepEqual(agents.map((a) => a.name).sort(), [
        "bug-investigator",
        "code-reviewer",
        "e2e-sentinel",
        "explorer",
        "gate-runner",
        "implementer",
        "knowledge-curator",
        "writer",
    ]);
    for (const agent of agents) {
        const claude = outputs.find((x) => x.path.endsWith("/agents/" + agent.name + ".md"));
        const codex = outputs.find((x) => x.path.endsWith("/agents/" + agent.name + ".toml"));
        assert.ok(claude && codex && typeof codex.content === "string");
        assert.equal(claude.content, readFileSync(join(root, claude.path), "utf8"));
        const role = parse(codex.content);
        assert.equal(role.name, agent.name);
        assert.ok(role.description);
        assert.doesNotMatch(
            String(role.developer_instructions),
            /\{\{runtime:|\.claude\/rules|chicio-labs-sdlc:|Persistent Agent Memory/,
        );
    }
});

test("missing runtime bindings fail generation", () => {
    assert.throws(() => bindInstructions({ name: "test", instructions: "{{runtime:missing}}" }, {}), /Missing/);
});

test("the CodeGraph block is idempotent and preserves other project settings", () => {
    const source = readFileSync(join(root, ".mcp.json"), "utf8");
    const { content } = codeGraphConfig(source, "# local\n[features]\nhooks = true\n");
    assert.match(content, /^# local/);
    assert.equal(codeGraphConfig(source, content).content, content);
    assert.deepEqual(JSON.parse(JSON.stringify(parse(content).mcp_servers)), {
        codegraph: { command: "codegraph", args: ["serve", "--mcp"] },
    });
    assert.throws(() => codeGraphConfig(source, "# BEGIN generated CodeGraph"), /markers/);
});

test("every reporting role receives the concrete contract in both harnesses", () => {
    const { outputs } = plan(root);
    for (const name of [
        "implementer",
        "explorer",
        "writer",
        "bug-investigator",
        "code-reviewer",
        "gate-runner",
        "e2e-sentinel",
    ]) {
        const claude = outputs.find((x) => x.path.endsWith("/agents/" + name + ".md"));
        const codex = outputs.find((x) => x.path.endsWith("/agents/" + name + ".toml"));
        assert.ok(String(claude?.content).includes(candidateResponse.instructions), name);
        assert.ok(
            String(parse(String(codex?.content)).developer_instructions).includes(candidateResponse.instructions),
            name,
        );
    }
});

test("reading a role preserves the candidate slot and rendering requires its binding", () => {
    const role = definitions(root).agents.find((agent) => agent.name === "bug-investigator");
    assert.ok(role);
    const slot = "{{candidateResponse}}";
    assert.ok(role.instructions.includes(slot));
    assert.throws(
        () => bindInstructions({ ...role, instructions: slot }, {}),
        /Missing candidateResponse for bug-investigator/,
    );
});
