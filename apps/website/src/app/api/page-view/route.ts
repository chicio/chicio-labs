import { after, NextRequest } from "next/server";
import { getClientIp } from "@/lib/network/network";
import { isWithinPageViewLimit } from "@/lib/page-view-limit/page-view-limit";
import { isCountablePagePath } from "@/lib/tracking/countable-page-path";
import { trackAnonymousPageView } from "@/lib/tracking/measurement-protocol";
import {
    isPersonUserAgent,
    isSameOriginRequest,
    isWithinBodyLimit,
    parsePageViewPath,
} from "@/lib/tracking/page-view-request";

/**
 * Whatever happened, the answer is the same: a script must learn nothing about which check stopped it.
 */
const noContent = () => new Response(null, { status: 204 });

const readPagePath = async (request: NextRequest): Promise<string | undefined> => {
    if (!isSameOriginRequest(request.headers)) {
        return undefined;
    }

    if (!request.headers.get("content-type")?.startsWith("text/plain")) {
        return undefined;
    }

    if (!isWithinBodyLimit(request.headers.get("content-length"))) {
        return undefined;
    }

    return parsePageViewPath(await request.text());
};

const countPageView = async (pagePath: string, headers: Headers) => {
    if (!isCountablePagePath(pagePath)) {
        return;
    }

    if (!isPersonUserAgent(headers.get("user-agent"))) {
        return;
    }

    if (!(await isWithinPageViewLimit(getClientIp(headers)))) {
        return;
    }

    await trackAnonymousPageView({ pagePath });
};

export async function POST(request: NextRequest) {
    try {
        const pagePath = await readPagePath(request);

        if (pagePath) {
            after(() => countPageView(pagePath, request.headers).catch(() => {}));
        }
    } catch {
        // Nothing a visitor sent may turn into an error response.
    }

    return noContent();
}
