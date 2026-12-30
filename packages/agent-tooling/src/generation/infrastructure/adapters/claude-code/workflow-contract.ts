import type { Artifact } from "../../../domain/models/artifact.ts";

const start = "// BEGIN generated candidate schema";
const end = "// END generated candidate schema";

export function workflowContract(path: string, source: string, schema: object): Artifact {
    const [before, region, ...extra] = source.split(start);
    const parts = source.split(end);
    if (!region?.includes(end) || extra.length || parts.length !== 2) {
        throw new Error("Expected one candidate schema region in " + path);
    }
    const declaration = "const CANDIDATES = " + JSON.stringify(schema, null, 4);
    return { path, content: before + [start, declaration, end].join("\n") + parts[1] };
}
