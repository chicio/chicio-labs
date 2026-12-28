import type { ArtifactReader } from "../ports/artifact-store.ts";
import type { Artifact } from "../../domain/models/artifact.ts";

export function checkGuidance(reader: ArtifactReader, outputs: readonly Artifact[]) {
    const paths = new Set<string>();
    for (const { path } of outputs) {
        if (paths.has(path)) {
            throw new Error("Conflicting outputs for " + path);
        }
        paths.add(path);
    }
    return reader.differences(outputs);
}
