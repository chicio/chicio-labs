import type { Artifact } from "../../domain/models/artifact.ts";

export interface ArtifactReader {
    differences(outputs: readonly Artifact[]): Artifact[];
}

export interface ArtifactStore extends ArtifactReader {
    write(output: Artifact): void;
}
