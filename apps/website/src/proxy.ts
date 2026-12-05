import { identifyAgentFamily } from "@/lib/tracking/agent-families";
import { trackAgentFetch } from "@/lib/tracking/measurement-protocol";
import { AgentRepresentation } from "@/types/configuration/agent-fetch";
import { NextFetchEvent, NextRequest, NextResponse } from "next/server";

export function proxy(request: NextRequest, event: NextFetchEvent) {
    const accept = request.headers.get("accept") ?? "";
    const userAgent = request.headers.get("user-agent") ?? "";
    const wantsMarkdown = accept.includes("text/markdown");
    const representation: AgentRepresentation = wantsMarkdown ? "markdown" : "html";
    const family = identifyAgentFamily(userAgent, representation);

    if (family) {
        event.waitUntil(trackAgentFetch({ pagePath: request.nextUrl.pathname, family, representation, userAgent }));
    }

    if (wantsMarkdown) {
        const url = request.nextUrl.clone();
        url.pathname = `/markdown${url.pathname}`;
        return NextResponse.rewrite(url);
    }

    return NextResponse.next();
}

export const config = {
    matcher: ["/((?!_next|markdown|api|static|.*\\..*).*)"],
};
