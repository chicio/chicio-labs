import { renderer } from "../shared/website-content.ts";

export const codexWebsite = renderer("ai-plugins/codex", {
    writer: "writer",
    command: "$write-post",
    title: "write-post",
    memory: "Report proposed notes only. Do not write Claude memory or create a branch. Stop here.",
    interview: "Use **`$grilling`** and **`$domain-modeling`**",
    followUp: "send a follow-up to the original writer subagent",
    afterPost: "and report any reusable lessons in chat only",
    memoryLabel: "proposed writer notes",
});
