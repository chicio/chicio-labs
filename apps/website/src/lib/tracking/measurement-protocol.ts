import { anonymousPageViewContentType } from "@/types/configuration/anonymous-page-view";
import {
    agentFetchEventName,
    agentFetchParams,
    agentUserAgentMaxLength,
    AgentPurpose,
    AgentRepresentation,
} from "@/types/configuration/agent-fetch";
import { googleAnalyticsPageParams } from "@/types/configuration/google-analytics-params";

const GA_MEASUREMENT_ID = "G-B992TEM300";
const GA_ENDPOINT = "https://www.google-analytics.com/mp/collect";

interface AgentFetch {
    pagePath: string;
    family: { name: string; purpose: AgentPurpose };
    representation: AgentRepresentation;
    userAgent: string;
    now?: Date;
}

interface AnonymousPageView {
    pagePath: string;
    now?: Date;
}

interface MeasurementProtocolEvent {
    name: string;
    params: Record<string, string | number>;
}

const utcDay = (date: Date) => date.toISOString().slice(0, 10).replaceAll("-", "");

const slugify = (value: string) => value.toLowerCase().replaceAll(/[^a-z0-9]+/g, "-");

/**
 * Only production writes into the real GA4 property: local development and Vercel previews must not.
 * Fails silent, and settles when the request does, so `waitUntil` keeps the work alive.
 */
const sendToMeasurementProtocol = async (clientId: string, event: MeasurementProtocolEvent) => {
    const apiSecret = process.env.GOOGLE_ANALYTICS_API_SECRET;

    if (!apiSecret || process.env.VERCEL_ENV !== "production") {
        return;
    }

    const url = `${GA_ENDPOINT}?measurement_id=${GA_MEASUREMENT_ID}&api_secret=${apiSecret}`;

    try {
        await fetch(url, {
            method: "POST",
            body: JSON.stringify({ client_id: clientId, events: [event] }),
        });
    } catch {
        // Fail silent: measuring must never break the request it measures.
    }
};

export const trackAgentFetch = async ({ pagePath, family, representation, userAgent, now }: AgentFetch) => {
    const day = utcDay(now ?? new Date());

    await sendToMeasurementProtocol(`agent.${slugify(family.name)}.${day}`, {
        name: agentFetchEventName,
        params: {
            [googleAnalyticsPageParams.pageLocation]: `https://www.fabrizioduroni.it${pagePath}`,
            [googleAnalyticsPageParams.pageTitle]: pagePath,
            [agentFetchParams.agentFamily]: family.name,
            [agentFetchParams.agentPurpose]: family.purpose,
            [agentFetchParams.representation]: representation,
            [agentFetchParams.agentUserAgent]: userAgent.slice(0, agentUserAgentMaxLength),
            session_id: Number(day),
            engagement_time_msec: 1,
        },
    });
};

/**
 * One client id per UTC day for every Anonymous Page View, so GA counts one user a day for them, and no
 * session. Nothing about the visitor is sent. The page title is the path because the client's title cannot
 * be trusted, and `content_type` tells these views apart from the ones GA collects with cookies.
 */
export const trackAnonymousPageView = async ({ pagePath, now }: AnonymousPageView) => {
    const day = utcDay(now ?? new Date());

    await sendToMeasurementProtocol(`anonymous.${day}`, {
        name: "page_view",
        params: {
            [googleAnalyticsPageParams.pageLocation]: `https://www.fabrizioduroni.it${pagePath}`,
            [googleAnalyticsPageParams.pageTitle]: pagePath,
            content_type: anonymousPageViewContentType,
        },
    });
};
