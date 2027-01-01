import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, cpSync, mkdtempSync, mkdirSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";

test("CLI preserves receipts across direct and extracted submissions", (t) => {
    // The CLI derives the repository root from its own path. Keep dependency resolution but isolate its inbox.
    const cache = resolve(import.meta.dirname, "../../.cache");
    mkdirSync(cache, { recursive: true });
    const root = mkdtempSync(join(cache, "knowledge-cli-"));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    const directory = join(root, "packages/agent-tooling/src/knowledge");
    cpSync(resolve(import.meta.dirname, "../../src/knowledge"), directory, { recursive: true });
    function run(command: string, input?: unknown, ...args: string[]) {
        const output = execFileSync(process.execPath, [join(directory, "index.ts"), command, ...args], {
            input: JSON.stringify(input),
            encoding: "utf8",
        });
        return JSON.parse(output);
    }

    const candidate = { observation: "lesson", evidence: "trace" };
    const workflow = { status: "failed", units: [{ knowledgeCandidates: [candidate] }], integration: null };
    const { id } = run("collect", [candidate]);
    assert.match(id, /^[a-f0-9]{64}$/);
    assert.deepEqual(
        run(
            "collect",
            JSON.parse(
                execFileSync(
                    process.execPath,
                    [
                        resolve(
                            import.meta.dirname,
                            "../../../../ai-plugins/claude-code/chicio-labs-sdlc/scripts/extract-knowledge-candidates.mjs",
                        ),
                    ],
                    { encoding: "utf8", input: JSON.stringify(workflow) },
                ),
            ),
        ),
        { id, count: 1, pending: true },
    );
    assert.deepEqual(run("pending"), [{ id, candidates: [candidate] }]);
    assert.deepEqual(run("acknowledge", undefined, id), { acknowledged: id });
    assert.deepEqual(run("collect", [candidate]), { acknowledged: id, count: 0 });
    assert.deepEqual(run("pending"), []);
});

test("Knowledge accepts candidate arrays without the SDLC wire format", () => {
    const directory = resolve(import.meta.dirname, "../../src/knowledge");
    for (const entry of readdirSync(directory, { recursive: true, encoding: "utf8" })) {
        if (entry.endsWith(".ts")) {
            assert.doesNotMatch(
                readFileSync(join(directory, entry), "utf8"),
                /enqueue-workflow|workflowCandidates|workflowResult|\.knowledgeCandidates\b|\bknowledgeCandidates\s*:/,
                entry,
            );
        }
    }
});
