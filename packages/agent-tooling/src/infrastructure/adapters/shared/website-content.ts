import type { WebsiteRenderer } from "../../../domain/ports/website-renderer.ts";

type Vocabulary = Record<
    "writer" | "command" | "title" | "memory" | "interview" | "followUp" | "afterPost" | "memoryLabel",
    string
>;

export function renderer(directory: string, vocabulary: Vocabulary): WebsiteRenderer {
    return (name, template) => ({
        path: directory + "/website-content/skills/" + name + "/SKILL.md",
        content: template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
            if (key === "skillDirectory") {
                return directory + "/website-content/skills/" + name;
            }
            if (!Object.hasOwn(vocabulary, key)) {
                throw new Error("Unknown Website Content slot: " + key);
            }
            return vocabulary[key as keyof Vocabulary];
        }),
    });
}
