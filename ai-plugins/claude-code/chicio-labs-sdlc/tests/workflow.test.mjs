import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../workflows/workflow.js", import.meta.url), "utf8");
const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;
const script = new AsyncFunction(
    "args",
    "agent",
    "parallel",
    "log",
    source.replace(/^export const meta =/m, "const meta ="),
);

/**
 * Runs the workflow as the Workflow tool would, with every agent answered from `answers` by its label. A label with no
 * answer fails the run, so a test names every agent call it expects.
 */
async function run(units, answers, options = {}) {
    const calls = [];
    const agent = async (prompt, opts) => {
        calls.push({ label: opts.label, prompt });
        if (!(opts.label in answers)) {
            throw new Error(`no scripted answer for ${opts.label}`);
        }
        return answers[opts.label];
    };
    const parallel = (thunks) => Promise.all(thunks.map((thunk) => thunk()));
    const args = {
        mode: "feature",
        slug: "demo",
        repoRoot: "/repo",
        featureBranch: "feat/demo",
        baseBranch: "main",
        planFile: "/scratch/plan.md",
        units,
        ...options,
    };
    const result = await script(args, agent, parallel, () => {});

    return {
        result,
        labels: calls.map((call) => call.label),
        promptOf: (label) => calls.find((c) => c.label === label).prompt,
    };
}

const unitChecks = { lint: "pass", validateArchitecture: "pass", typecheck: "pass", testRun: "pass" };
const mutation = { status: "ran", reason: "", survivors: [] };
const implemented = {
    status: "done",
    baseSha: "base",
    summary: "built",
    commits: ["c1"],
    unitChecks,
    checksOutput: "all green",
    mutation,
    blockers: [],
};
const fixed = (...ids) => ({
    status: "done",
    resolutions: ids.map((id) => ({ id, outcome: "fixed", note: "done" })),
    commits: ["c2"],
    unitChecks,
    checksOutput: "all green",
    mutation,
    blockers: [],
});
const finding = (id) => ({ id, file: "a/x.ts", summary: `finding ${id}`, direction: `fix ${id}` });
const review = (verdict, blocking, rebuttalDecisions = []) => ({
    verdict,
    blocking,
    nonBlocking: [],
    rebuttalDecisions,
});
const green = {
    incompleteTasks: [],
    verdict: "GREEN",
    checks: {
        lint: "pass",
        validateArchitecture: "pass",
        knip: "pass",
        typecheck: "pass",
        testRun: "pass",
        build: "pass",
        testE2e: "skipped",
    },
    touchesUi: false,
    failures: "",
    environment: "",
};

const unit = (id) => ({ id, title: `unit ${id}`, owns: [`${id}/**`], dependsOn: [], touchesUi: false });
const twoUnits = [unit("WU1"), unit("WU2")];
const parallelWave = {
    "WU1:implement": implemented,
    "WU2:implement": implemented,
    "WU2:review-r1": review("PASS", []),
    "merge:WU1+WU2": { merged: ["WU1", "WU2"], conflicts: [], installed: false },
    "merge:WU2": { merged: ["WU2"], conflicts: [], installed: false },
    "full-checks-r1": green,
    "integration-review-r1": review("PASS", []),
};

describe("workflow", () => {
    describe("Unit Review", () => {
        test("converges on a PASS that still lists the finding it ruled resolved, with no further fix round", async () => {
            const { result, labels } = await run(twoUnits, {
                ...parallelWave,
                "WU1:review-r1": review("CHANGES_REQUIRED", [finding("B1")]),
                "WU1:fix-r1": fixed("B1"),
                "WU1:review-r2": review("PASS", [finding("B1")]),
            });

            assert.equal(result.status, "converged");
            assert.equal(result.units[0].status, "converged");
            assert.equal(result.units[0].rounds, 2);
            assert.deepEqual(result.units[0].blocking, []);
            assert.ok(!labels.includes("WU1:fix-r2"));
        });

        test("sends every finding of a CHANGES_REQUIRED review to a fix round", async () => {
            const { result, promptOf } = await run(twoUnits, {
                ...parallelWave,
                "WU1:review-r1": review("CHANGES_REQUIRED", [finding("B1"), finding("B2")]),
                "WU1:fix-r1": fixed("B1", "B2"),
                "WU1:review-r2": review("PASS", []),
            });

            assert.match(promptOf("WU1:fix-r1"), /B1\. a\/x\.ts — finding B1/);
            assert.match(promptOf("WU1:fix-r1"), /B2\. a\/x\.ts — finding B2/);
            assert.equal(result.units[0].status, "converged");
        });

        test("drops a withdrawn finding from what a CHANGES_REQUIRED review leaves open", async () => {
            const { promptOf } = await run(twoUnits, {
                ...parallelWave,
                "WU1:review-r1": review(
                    "CHANGES_REQUIRED",
                    [finding("B1"), finding("B2")],
                    [{ id: "B1", decision: "withdraw", reason: "the rebuttal holds" }],
                ),
                "WU1:fix-r1": fixed("B2"),
                "WU1:review-r2": review("PASS", []),
            });

            assert.doesNotMatch(promptOf("WU1:fix-r1"), /finding B1/);
            assert.match(promptOf("WU1:fix-r1"), /finding B2/);
        });

        test("stops a Work Unit whose findings are still open after the last round", async () => {
            const { result } = await run(twoUnits, {
                ...parallelWave,
                "WU1:review-r1": review("CHANGES_REQUIRED", [finding("B1")]),
                "WU1:fix-r1": fixed("B1"),
                "WU1:review-r2": review("CHANGES_REQUIRED", [finding("B1")]),
            });

            assert.equal(result.status, "partial");
            assert.equal(result.units[0].status, "exhausted");
            assert.deepEqual(
                result.units[0].blocking.map((f) => f.id),
                ["B1"],
            );
        });
    });

    describe("Integration Review", () => {
        test("converges on a PASS that still lists the finding it ruled resolved, with no further fix round", async () => {
            const { result, labels } = await run([unit("WU1")], {
                "WU1:implement": implemented,
                "full-checks-r1": green,
                "integration-review-r1": review("CHANGES_REQUIRED", [finding("B1")]),
                "integration-fix-r1": fixed("B1"),
                "full-checks-r2": green,
                "integration-review-r2": review("PASS", [finding("B1")]),
            });

            assert.equal(result.status, "converged");
            assert.equal(result.integration.rounds, 2);
            assert.deepEqual(result.integration.blocking, []);
            assert.ok(!labels.includes("integration-fix-r2"));
        });

        test("stops when the findings are still open after the last round", async () => {
            const { result } = await run([unit("WU1")], {
                "WU1:implement": implemented,
                "full-checks-r1": green,
                "integration-review-r1": review("CHANGES_REQUIRED", [finding("B1")]),
                "integration-fix-r1": fixed("B1"),
                "full-checks-r2": green,
                "integration-review-r2": review("CHANGES_REQUIRED", [finding("B1")]),
            });

            assert.equal(result.status, "exhausted");
        });
    });
});

test("partial runs preserve candidates without leaking them across work units", async () => {
    const candidate = { observation: "A", evidence: "B" };
    const { result } = await run(twoUnits, {
        ...parallelWave,
        "WU1:implement": { ...implemented, status: "blocked", blockers: ["missing"], knowledgeCandidates: [candidate] },
    });
    assert.equal(result.status, "partial");
    assert.deepEqual(result.units[0].knowledgeCandidates, [
        { ...candidate, origin: { agent: "implementer", harness: "claude-code" } },
    ]);
    assert.deepEqual(result.units[1].knowledgeCandidates, []);
});

test("invalid graphs stop before dispatch", async () => {
    for (const graph of [
        [],
        [unit("WU1"), unit("WU1")],
        [{ ...unit("WU1"), dependsOn: ["WU1"] }],
        [{ ...unit("WU1"), dependsOn: ["missing"] }],
    ]) {
        await assert.rejects(run(graph, {}), /Work Unit Graph/);
    }
});

test("a missing or unavailable UI assessment prevents convergence", async () => {
    for (const sentinel of [null, { verdict: "SETUP_ISSUE", blocking: [], nonBlocking: [] }]) {
        const { result } = await run([{ ...unit("WU1"), touchesUi: true }], {
            "WU1:implement": implemented,
            "full-checks-r1": { ...green, checks: { ...green.checks, testE2e: "pass" } },
            "integration-review-r1": review("PASS", []),
            "live-qa-r1": sentinel,
        });
        assert.equal(result.status, "environment");
    }
});

test("required checks cannot be skipped by returning GREEN", async () => {
    const { result } = await run([unit("WU1")], {
        "WU1:implement": implemented,
        "full-checks-r1": { ...green, checks: { ...green.checks, build: "skipped" } },
    });
    assert.equal(result.status, "environment");
});

test("incomplete evidence cannot converge or hide a confirmed failure", async () => {
    for (const gate of [
        { ...green, incompleteTasks: undefined },
        { ...green, incompleteTasks: ["build website interrupted"] },
        {
            ...green,
            verdict: "RED",
            checks: { ...green.checks, build: "fail" },
            incompleteTasks: ["build website interrupted"],
        },
    ]) {
        const { result } = await run([unit("WU1")], {
            "WU1:implement": implemented,
            "full-checks-r1": gate,
        });
        assert.equal(result.status, "environment");
        assert.equal(result.integration.checks.checks.build, gate.checks.build);
        assert.equal(result.integration.checks.verdict, gate.verdict);
    }
});

test("human acceptance preserves the failed checks and the exception", async () => {
    const { result } = await run(
        [unit("WU1")],
        {
            "WU1:implement": implemented,
            "full-checks-r1": { ...green, verdict: "RED", checks: { ...green.checks, build: "fail" } },
            "integration-review-r1": review("PASS", []),
        },
        {
            maxIntegrationRounds: 1,
            resolutions: { integration: { action: "accept", note: "Owner verified pre-existing build failure" } },
        },
    );
    assert.equal(result.status, "accepted-with-exceptions");
    assert.equal(result.integration.checks.checks.build, "fail");
    assert.match(result.integration.acceptedByHuman, /Owner/);
});

test("accepting a unit propagates exceptions through integration and dependency scheduling", async () => {
    const { result } = await run(
        [unit("WU1"), { ...unit("WU2"), dependsOn: ["WU1"] }],
        {
            "WU1:implement": implemented,
            "WU1:review-r1": review("CHANGES_REQUIRED", [finding("B1")]),
            "WU2:implement": implemented,
            "WU2:review-r1": review("PASS", []),
            "full-checks-r1": green,
            "integration-review-r1": review("PASS", []),
        },
        {
            maxUnitRounds: 1,
            resolutions: { WU1: { action: "accept", note: "Owner accepts documented residual risk" } },
        },
    );
    assert.equal(result.status, "accepted-with-exceptions");
    assert.equal(result.units[0].blocking[0].id, "B1");
    assert.equal(result.units[1].status, "converged");
    assert.equal(result.integration.status, "converged");
});

test("missing independent review cannot be accepted by a resolution", async () => {
    const { result } = await run(
        [unit("WU1")],
        {
            "WU1:implement": implemented,
            "full-checks-r1": green,
            "integration-review-r1": null,
        },
        { resolutions: { integration: { action: "accept", note: "no reviewer" } } },
    );
    assert.equal(result.status, "failed");
});

test("a missing mandatory check blocks dependents without another review round", async () => {
    const { result, labels } = await run([unit("WU1"), { ...unit("WU2"), dependsOn: ["WU1"] }], {
        "WU1:implement": { ...implemented, unitChecks: { ...unitChecks, lint: "unavailable" } },
    });
    assert.equal(result.status, "partial");
    assert.equal(result.units[0].status, "blocked");
    assert.equal(result.units[1].status, "skipped");
    assert.deepEqual(labels, ["WU1:implement"]);
});
