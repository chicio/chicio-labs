import { workflowCandidates } from "../../src/knowledge/infrastructure/workflow-candidates.ts";
import { FileSystemKnowledgeInbox } from "../../src/knowledge/infrastructure/inbox.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, mkdirSync, writeFileSync, rmSync, symlinkSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { createKnowledge } from "../../src/knowledge/composition-root.ts";
import { workspaceDirectories } from "../../src/knowledge/infrastructure/workspaces.ts";
import { newKnowledgeNote } from "../../src/knowledge/infrastructure/markdown.ts";

test("discovers Website and Agent Tooling in Chicio Labs", () => {
    const dirs = workspaceDirectories(resolve(import.meta.dirname, "../../../.."));
    assert.equal(dirs.get("website")?.endsWith("apps/website/docs/knowledge"), true);
    assert.ok(dirs.has("agent-tooling"));
});

test("round trips Markdown and validates before persisting", (t) => {
    const root = mkdtempSync(join(tmpdir(), "knowledge-"));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    writeFileSync(join(root, "package.json"), '{"workspaces":["apps/*"]}');
    mkdirSync(join(root, "apps/site"), { recursive: true });
    writeFileSync(join(root, "apps/site/package.json"), '{"name":"site"}');
    const note = newKnowledgeNote({ title: "A: B", summary: "context", body: "# text", owner: "site", type: "lesson" });
    const db = createKnowledge(root);
    const id = db.create(note);
    assert.deepEqual(db.get(id), note);
    assert.throws(() => db.update({ ...note, owner: "missing" }));
    assert.throws(() => db.create(note));
    db.update({ ...note, title: "renamed", body: "revised" });
    assert.equal(db.get(id).body, "revised");
    assert.equal(db.search({ text: "revised" })[0].id, id);
    assert.equal(createKnowledge(root).get(id).body, "revised");
    symlinkSync("apps/site/docs", join(root, "docs"));
    assert.throws(() => createKnowledge(root), /symlink/);
});

test("inbox survives a new session and acknowledges only named batches", (t) => {
    const root = mkdtempSync(join(tmpdir(), "knowledge-inbox-"));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    const candidate = { observation: "lesson", evidence: "source" };
    const a = new FileSystemKnowledgeInbox(root).enqueue([candidate]);
    const b = new FileSystemKnowledgeInbox(root).enqueue([candidate]);
    assert.equal(new FileSystemKnowledgeInbox(root).pending().length, 2);
    assert.throws(() => new FileSystemKnowledgeInbox(root).acknowledge("../"));
    assert.throws(() => new FileSystemKnowledgeInbox(root).enqueue([]));
    new FileSystemKnowledgeInbox(root).acknowledge(a.id);
    assert.deepEqual(new FileSystemKnowledgeInbox(root).pending(), [{ id: b.id, candidates: [candidate] }]);
});

test("workflow ingress survives partial results and repeated delivery before and after curation", (t) => {
    const root = mkdtempSync(join(tmpdir(), "knowledge-flow-"));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    const inbox = new FileSystemKnowledgeInbox(root);
    const a = { observation: "first", evidence: "file", origin: { agent: "implementer", harness: "claude-code" } };
    const b = { observation: "second", evidence: "test" };
    const partial = { status: "partial", units: [{}, { knowledgeCandidates: [a, a, b] }], integration: null };
    const result = inbox.collect(workflowCandidates(partial));
    assert.equal(result.count, 2);
    assert.ok("id" in result && result.id);
    assert.equal(result.id, "13c616ff9c5f5e01045e98f6ca25a9280b486285564fad6f0768d31c0c78cbe0");
    assert.deepEqual(inbox.pending(), [{ id: result.id, candidates: [a, b] }]);
    const retry = {
        status: "converged",
        units: [{ knowledgeCandidates: [b] }],
        integration: { knowledgeCandidates: [a] },
    };
    const next = new FileSystemKnowledgeInbox(root);
    assert.deepEqual(next.collect(workflowCandidates(retry)), { ...result, pending: true });
    assert.deepEqual(next.collect([b, a, b]), { ...result, pending: true });
    assert.equal(next.pending().length, 1);
    next.acknowledge(result.id);
    assert.deepEqual(next.collect(workflowCandidates(retry)), { acknowledged: result.id, count: 0 });
    assert.deepEqual(next.collect([a, b]), { acknowledged: result.id, count: 0 });
    assert.deepEqual(next.pending(), []);
    assert.equal(next.collect([a, b, { ...a, origin: { agent: "reviewer" } }]).count, 3);
});

test("empty, malformed or sensitive workflow results never create a batch", (t) => {
    const root = mkdtempSync(join(tmpdir(), "knowledge-flow-"));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    const inbox = new FileSystemKnowledgeInbox(root);
    const result = { status: "partial", units: [{}], integration: null };
    assert.deepEqual(inbox.collect(workflowCandidates(result)), { count: 0 });
    assert.throws(() => inbox.collect(workflowCandidates({})));
    for (const evidence of [" ", "x".repeat(8193), "-----BEGIN PRIVATE KEY-----", null]) {
        assert.throws(() =>
            inbox.collect(
                workflowCandidates({
                    ...result,
                    units: [{ knowledgeCandidates: [{ observation: "test", evidence }] }],
                }),
            ),
        );
    }
    assert.deepEqual(inbox.pending(), []);
});

test("collection ignores workflow outcomes and preserves candidates from every stage", (t) => {
    const root = mkdtempSync(join(tmpdir(), "knowledge-flow-"));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    const inbox = new FileSystemKnowledgeInbox(root);
    const unit = { observation: "unit", evidence: "trace" };
    const integration = { observation: "integration", evidence: "log" };
    const result = inbox.collect([unit, integration]);
    assert.equal(result.count, 2);
    for (const status of ["failed", "blocked", "environment", "future", undefined]) {
        const input = {
            status,
            units: [{ knowledgeCandidates: [unit] }],
            integration: { knowledgeCandidates: [integration] },
        };
        assert.deepEqual(inbox.collect(workflowCandidates(input)), { ...result, pending: true });
    }
});

test("collection validates the complete array before writing and ignores empty arrays", (t) => {
    const root = mkdtempSync(join(tmpdir(), "knowledge-collect-"));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    const inbox = new FileSystemKnowledgeInbox(root);
    assert.deepEqual(inbox.collect([]), { count: 0 });
    const good = { observation: "lesson", evidence: "source" };
    for (const bad of [null, { ...good, status: "failed" }, { ...good, evidence: "-----BEGIN PRIVATE KEY-----" }]) {
        assert.throws(() => inbox.collect([good, bad]));
    }
    assert.deepEqual(inbox.pending(), []);
});

test("CLI shares pending batches and receipts across collect and enqueue-workflow", (t) => {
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
    assert.deepEqual(run("enqueue-workflow", workflow), { id, count: 1, pending: true });
    assert.deepEqual(run("pending"), [{ id, candidates: [candidate] }]);
    assert.deepEqual(run("acknowledge", undefined, id), { acknowledged: id });
    assert.deepEqual(run("collect", [candidate]), { acknowledged: id, count: 0 });
    assert.deepEqual(run("pending"), []);
});
