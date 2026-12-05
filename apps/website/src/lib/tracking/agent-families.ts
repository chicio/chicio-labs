import { AgentPurpose, AgentRepresentation, otherAgentFamily } from "@/types/configuration/agent-fetch";

export interface AgentFamily {
    name: string;
    purpose: AgentPurpose;
    userAgentToken: string;
}

const family = (name: string, purpose: AgentPurpose, userAgentToken: string = name): AgentFamily => ({
    name,
    purpose,
    userAgentToken: userAgentToken.toLowerCase(),
});

// Specific tokens come before generic ones: the first match wins.
export const agentFamilies: AgentFamily[] = [
    family("ChatGPT-User", "user"),
    family("Claude-User", "user"),
    family("Perplexity-User", "user"),
    family("MistralAI-User", "user"),
    family("OAI-SearchBot", "search"),
    family("Claude-SearchBot", "search"),
    family("PerplexityBot", "search"),
    family("DuckAssistBot", "search"),
    family("Applebot", "search"),
    family("GPTBot", "training"),
    family("ClaudeBot", "training"),
    family("anthropic-ai", "training"),
    family("CCBot", "training"),
    family("Bytespider", "training"),
    family("meta-externalagent", "training"),
    family("Amazonbot", "training"),
    family("cohere-ai", "training"),
    family("Diffbot", "training"),
    family("curl", "tool"),
    family("Wget", "tool"),
    family("python-requests", "tool"),
    family("python-httpx", "tool"),
    family("aiohttp", "tool"),
    family("node-fetch", "tool"),
    family("undici", "tool"),
    family("axios", "tool"),
    family("Go-http-client", "tool"),
    family("node", "tool"),
];

export const identifyAgentFamily = (
    userAgent: string,
    representation: AgentRepresentation,
): Pick<AgentFamily, "name" | "purpose"> | null => {
    const normalizedUserAgent = userAgent.toLowerCase();
    const matched = agentFamilies.find(
        (candidate) =>
            (representation === "markdown" || candidate.purpose !== "tool") &&
            normalizedUserAgent.includes(candidate.userAgentToken),
    );

    if (matched) {
        return { name: matched.name, purpose: matched.purpose };
    }

    return representation === "markdown" ? { name: otherAgentFamily, purpose: "tool" } : null;
};
