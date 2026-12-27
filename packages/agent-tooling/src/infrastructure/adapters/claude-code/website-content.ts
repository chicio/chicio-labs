import { renderer } from "../shared/website-content.ts";

export const claudeWebsite = renderer("ai-plugins/claude-code", {
    writer: "website-content:writer",
    command: "/website-content:write-post",
    title: "website-content:write-post",
    memory: "Dispatch the agent's memory-update workflow",
    interview: "Load **`grilling`** and **`domain-modeling`** with the Skill tool",
    followUp: "SendMessage",
    afterPost: "and update its memory with the new Post",
    memoryLabel: "writer memory updates",
});
