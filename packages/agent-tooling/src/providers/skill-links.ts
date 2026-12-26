import { relative } from "node:path/posix";
import type { SkillDistributor } from "../application/shared-guidance.ts";

export function skillLinks(source: string, destination: string): SkillDistributor {
    return (names) =>
        names.map((name) => ({ path: destination + "/" + name, target: relative(destination, source + "/" + name) }));
}
