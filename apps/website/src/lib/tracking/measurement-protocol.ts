import {
    agentFetchEventName,
    agentFetchParams,
    agentUserAgentMaxLength,
    AgentPurpose,
    AgentRepresentation,
} from "@/types/configuration/agent-fetch";

const GA_MEASUREMENT_ID = "G-B992TEM300";
const GA_ENDPOINT = "https://www.google-analytics.com/mp/collect";

interface AgentFetch {
    pagePath: string;
    family: { name: string; purpose: AgentPurpose };
    representation: AgentRepresentation;
    userAgent: string;
    now?: Date;
}

const utcDay = (date: Date) => date.toISOString().slice(0, 10).replaceAll("-", "");

const slugify = (value: string) => value.toLowerCase().replaceAll(/[^a-z0-9]+/g, "-");

export const trackAgentFetch = async ({ pagePath, family, representation, userAgent, now }: AgentFetch) => {
    const apiSecret = process.env.GOOGLE_ANALYTICS_API_SECRET;

    if (!apiSecret) {
        return;
    }

    const day = utcDay(now ?? new Date());
    const url = `${GA_ENDPOINT}?measurement_id=${GA_MEASUREMENT_ID}&api_secret=${apiSecret}`;

    try {
        await fetch(url, {
            method: "POST",
            body: JSON.stringify({
                client_id: `agent.${slugify(family.name)}.${day}`,
                events: [
                    {
                        name: agentFetchEventName,
                        params: {
                            [agentFetchParams.pageLocation]: `https://www.fabrizioduroni.it${pagePath}`,
                            [agentFetchParams.pageTitle]: pagePath,
                            [agentFetchParams.agentFamily]: family.name,
                            [agentFetchParams.agentPurpose]: family.purpose,
                            [agentFetchParams.representation]: representation,
                            [agentFetchParams.agentUserAgent]: userAgent.slice(0, agentUserAgentMaxLength),
                            session_id: Number(day),
                            engagement_time_msec: 1,
                        },
                    },
                ],
            }),
        });
    } catch {
        // Fail silent: measuring an Agent Fetch must never break the request it measures.
    }
};
