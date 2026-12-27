import type { ArtifactStore } from "../ports/artifact-store.ts";
import type { Artifact } from "../../domain/models/artifact.ts";
import { checkGuidance } from "./check-guidance.ts";

export function generateGuidance(store: ArtifactStore, outputs: readonly Artifact[]) {
    for (const artifact of checkGuidance(store, outputs)) {
        store.write(artifact);
    }
}
