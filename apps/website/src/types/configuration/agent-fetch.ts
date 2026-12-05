export const agentFetchEventName = "agent_fetch";

export const agentPurposes = ["user", "search", "training", "tool"] as const;

export type AgentPurpose = (typeof agentPurposes)[number];

export const agentRepresentations = ["markdown", "html"] as const;

export type AgentRepresentation = (typeof agentRepresentations)[number];

export const agentFetchParams = {
    pageLocation: "page_location",
    pageTitle: "page_title",
    agentFamily: "agent_family",
    agentPurpose: "agent_purpose",
    representation: "representation",
    agentUserAgent: "agent_user_agent",
} as const;

export const otherAgentFamily = "Other";

export const agentUserAgentMaxLength = 100;
