import { isbot } from "isbot";
import { identifyAgentFamily } from "@/lib/tracking/agent-families";

export const pageViewBodyMaxBytes = 1024;

/**
 * The page view must come from a page of this site: the `Origin` header carries this host, and
 * `Sec-Fetch-Site`, when the browser sends it, says `same-origin`. A browser always sends `Origin` on a
 * POST, so a request without one is a script.
 */
export const isSameOriginRequest = (headers: Headers): boolean => {
    const origin = headers.get("origin");
    const host = headers.get("host");

    if (!origin || !host) {
        return false;
    }

    try {
        if (new URL(origin).host !== host) {
            return false;
        }
    } catch {
        return false;
    }

    const fetchSite = headers.get("sec-fetch-site");

    return fetchSite === null || fetchSite === "same-origin";
};

export const isWithinBodyLimit = (contentLength: string | null): boolean =>
    contentLength === null || Number(contentLength) <= pageViewBodyMaxBytes;

/**
 * The body is the path of the page and nothing else: it starts with a slash and has neither a query
 * string nor a fragment. Returns the path, or undefined when the body is anything else.
 */
export const parsePageViewPath = (body: string): string | undefined => {
    if (new TextEncoder().encode(body).length > pageViewBodyMaxBytes) {
        return undefined;
    }

    if (!body.startsWith("/") || body.includes("?") || body.includes("#")) {
        return undefined;
    }

    return body;
};

/**
 * People only. A request with no user agent, a known crawler, or a named Agent Family is dropped: the
 * Agent Families are already counted as Agent Fetches by the proxy.
 */
export const isPersonUserAgent = (userAgent: string | null): boolean => {
    if (!userAgent) {
        return false;
    }

    return !isbot(userAgent) && identifyAgentFamily(userAgent, "html") === null;
};
