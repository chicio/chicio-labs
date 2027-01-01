import { mutationCommand } from "./delivery-policies.ts";
import type { Delivery } from "../../../domain/sdlc/delivery.ts";

function checkSchema(checks: Record<string, string>) {
    const required = Object.keys(checks);
    const outcome = { type: "string", enum: ["pass", "fail", "skipped", "unavailable"] };
    return { type: "object", properties: Object.fromEntries(required.map((key) => [key, outcome])), required };
}

export function deliveryContracts(delivery: Delivery, candidates: object) {
    const unitChecks = checkSchema(delivery.unitChecks);
    const survivor = {
        type: "object",
        properties: {
            id: { type: "string", description: "the runner's id for the Surviving Mutant: M1, M2, …" },
            file: { type: "string" },
            line: { type: "integer" },
            mutator: { type: "string" },
            replacement: { type: "string" },
            outcome: {
                type: "string",
                enum: ["survived", "no coverage", "timeout"],
                description:
                    "the runner's suffix: none is survived, ' (no coverage)' is no coverage, ' (timeout)' is " +
                    "timeout (labelled like any other; killed with no new test when the mutant makes the code loop forever)",
            },
            label: {
                type: "string",
                enum: ["killed", "equivalent", "accepted"],
                description:
                    "killed: a new test kills it, confirmed by re-running; equivalent: no observable behaviour " +
                    "changes; accepted: behaviour not worth a test, never on behaviour the Approved Plan specifies",
            },
            reason: { type: "string", description: "the test that kills it, or why it is equivalent or accepted" },
            supersedes: {
                type: "string",
                description:
                    "only when this entry restates a Surviving Mutant from an earlier round under a new label: " +
                    'that round and id, e.g. "implement M2"',
            },
        },
        required: ["id", "file", "line", "mutator", "label", "reason"],
    };
    const mutation = {
        type: "object",
        description:
            "the report of `" +
            mutationCommand(delivery) +
            " -- --changed <baseSha>` over the lines you changed; not a check",
        properties: {
            status: {
                type: "string",
                enum: ["ran", "skipped", "error"],
                description: "error is never reported as skipped",
            },
            reason: { type: "string", description: "the runner's reason for skipped or error; empty after a run" },
            survivors: { type: "array", items: survivor, description: "every Surviving Mutant, labelled" },
        },
        required: ["status", "survivors"],
    };
    const implementation = {
        type: "object",
        properties: {
            knowledgeCandidates: candidates,
            status: { type: "string", enum: ["done", "blocked"] },
            baseSha: {
                type: "string",
                description: "HEAD of the branch you worked on, recorded before your first commit",
            },
            summary: { type: "string" },
            commits: { type: "array", items: { type: "string" } },
            unitChecks: unitChecks,
            checksOutput: { type: "string", description: "the tail of each check run, real output" },
            mutation: mutation,
            blockers: {
                type: "array",
                items: { type: "string" },
                description: "why you stopped, e.g. a file you do not own",
            },
            uncertainties: { type: "array", items: { type: "string" } },
        },
        required: [
            "knowledgeCandidates",
            "status",
            "baseSha",
            "summary",
            "commits",
            "unitChecks",
            "checksOutput",
            "mutation",
            "blockers",
        ],
    };
    const fix = {
        type: "object",
        properties: {
            knowledgeCandidates: candidates,
            status: { type: "string", enum: ["done", "blocked"] },
            resolutions: {
                type: "array",
                items: {
                    type: "object",
                    properties: {
                        id: { type: "string" },
                        outcome: { type: "string", enum: ["fixed", "rebutted"] },
                        note: { type: "string" },
                    },
                    required: ["id", "outcome", "note"],
                },
            },
            commits: { type: "array", items: { type: "string" } },
            unitChecks: unitChecks,
            checksOutput: { type: "string" },
            mutation: mutation,
            blockers: { type: "array", items: { type: "string" } },
        },
        required: [
            "knowledgeCandidates",
            "status",
            "resolutions",
            "commits",
            "unitChecks",
            "checksOutput",
            "mutation",
            "blockers",
        ],
    };
    const finding = {
        type: "object",
        properties: {
            id: { type: "string", description: "B1, B2, …; keep the same id for the same finding across rounds" },
            file: { type: "string" },
            summary: { type: "string" },
            direction: { type: "string" },
        },
        required: ["id", "summary", "direction"],
    };
    const review = {
        type: "object",
        properties: {
            knowledgeCandidates: candidates,
            verdict: { type: "string", enum: ["PASS", "CHANGES_REQUIRED"] },
            blocking: {
                type: "array",
                items: finding,
                description:
                    "only the findings still open after this round: empty on a PASS. A finding fixed or withdrawn " +
                    "is not listed here; put its ruling in nonBlocking if it is worth keeping",
            },
            nonBlocking: { type: "array", items: { type: "string" } },
            rebuttalDecisions: {
                type: "array",
                items: {
                    type: "object",
                    properties: {
                        id: { type: "string" },
                        decision: { type: "string", enum: ["withdraw", "reassert"] },
                        reason: { type: "string" },
                    },
                    required: ["id", "decision", "reason"],
                },
            },
        },
        required: ["knowledgeCandidates", "verdict", "blocking", "nonBlocking", "rebuttalDecisions"],
    };
    const validation = {
        type: "object",
        properties: {
            knowledgeCandidates: candidates,
            verdict: { type: "string", enum: ["GREEN", "RED", "ENVIRONMENT"] },
            checks: checkSchema({ ...delivery.unitChecks, ...delivery.integrationChecks, ...delivery.uiChecks }),
            touchesUi: { type: "boolean" },
            failures: { type: "string", description: "per failing check: the file/test/rule and a 5–20 line excerpt" },
            environment: { type: "string" },
            incompleteTasks: {
                type: "array",
                items: { type: "string" },
                description:
                    "Unfinished tasks with check ID, scope, cause and retry command. Empty only for complete evidence.",
            },
        },
        required: [
            "knowledgeCandidates",
            "verdict",
            "checks",
            "touchesUi",
            "failures",
            "environment",
            "incompleteTasks",
        ],
    };
    const visualReview = {
        type: "object",
        properties: {
            knowledgeCandidates: candidates,
            verdict: { type: "string", enum: ["PASS", "FAIL", "SETUP_ISSUE"] },
            blocking: { type: "array", items: finding },
            nonBlocking: { type: "array", items: { type: "string" } },
        },
        required: ["knowledgeCandidates", "verdict", "blocking", "nonBlocking"],
    };

    return { implementation, fix, review, validation, visualReview };
}

export type DeliveryContracts = ReturnType<typeof deliveryContracts>;
