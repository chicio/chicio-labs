import { readFileSync } from "node:fs";

function candidates(record) {
    if (!record || typeof record !== "object" || Array.isArray(record)) {
        throw new Error("Expected an SDLC stage record");
    }
    const { knowledgeCandidates = [] } = record;
    if (!Array.isArray(knowledgeCandidates)) {
        throw new Error("Expected an array of Knowledge Candidates");
    }
    return knowledgeCandidates;
}

const { units, integration } = JSON.parse(readFileSync(0, "utf8"));
if (!Array.isArray(units)) {
    throw new Error("Expected Work Unit results");
}
const records = integration === null ? units : [...units, integration];
process.stdout.write(JSON.stringify(records.flatMap(candidates)));
