import type { WebsiteRenderer } from "../application/website-content.ts";
type Vocabulary = Record<
    "writer" | "command" | "title" | "memory" | "interview" | "followUp" | "afterPost" | "memoryLabel",
    string
>;
function renderer(directory: string, vocabulary: Vocabulary): WebsiteRenderer {
    return (name, template) => ({
        path: directory + "/website-content/skills/" + name + "/SKILL.md",
        content: template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
            if (!Object.hasOwn(vocabulary, key)) throw new Error("Unknown Website Content slot: " + key);
            return vocabulary[key as keyof Vocabulary];
        }),
    });
}
export const claudeWebsite = renderer("claude-plugins", {
    writer: "website-content:writer",
    command: "/website-content:write-post",
    title: "website-content:write-post",
    memory: "Dispatch the agent's memory-update workflow",
    interview: "Load **`grilling`** and **`domain-modeling`** with the Skill tool",
    followUp: "SendMessage",
    afterPost: "and update its memory with the new Post",
    memoryLabel: "writer memory updates",
});
export const codexWebsite = renderer("codex-plugins", {
    writer: "writer",
    command: "$write-post",
    title: "write-post",
    memory: "Report proposed notes only. Do not write Claude memory or create a branch. Stop here.",
    interview: "Use **`$grilling`** and **`$domain-modeling`**",
    followUp: "send a follow-up to the original writer subagent",
    afterPost: "and report any reusable lessons in chat only",
    memoryLabel: "proposed writer notes",
});
