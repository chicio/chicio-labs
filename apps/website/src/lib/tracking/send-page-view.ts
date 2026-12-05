import { anonymousPageViewEndpoint } from "@/types/configuration/anonymous-page-view";

/**
 * Tells our server the path of the page that was viewed, and nothing else: a plain text body, no cookies
 * beyond what the browser attaches to any request to this origin. `sendBeacon` survives the page being
 * closed; `fetch` with `keepalive` gives the same guarantee where the beacon is missing or refuses.
 */
export const sendPageView = (path: string): void => {
    if (typeof navigator.sendBeacon === "function" && navigator.sendBeacon(anonymousPageViewEndpoint, path)) {
        return;
    }

    fetch(anonymousPageViewEndpoint, {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: path,
        keepalive: true,
    }).catch(() => {});
};
