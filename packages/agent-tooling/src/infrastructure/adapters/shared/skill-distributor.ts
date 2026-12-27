import type { SkillDistributor } from "../../../domain/ports/skill-distributor.ts";

export function copySkills(destination: string): SkillDistributor {
    return (skills) =>
        skills.flatMap(({ name, files }) =>
            files.map((file) => ({ ...file, path: destination + "/" + name + "/" + file.path })),
        );
}
