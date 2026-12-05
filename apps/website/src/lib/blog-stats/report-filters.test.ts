import { describe, it, expect } from "vitest";
import { exactMatch, withoutAnonymousPageViews } from "./report-filters";

describe("report-filters", () => {
    describe("exactMatch", () => {
        it("matches a field against one exact value", () => {
            expect(exactMatch("eventName", "agent_fetch")).toEqual({
                filter: { fieldName: "eventName", stringFilter: { matchType: "EXACT", value: "agent_fetch" } },
            });
        });
    });

    describe("withoutAnonymousPageViews", () => {
        it("negates the anonymous content type", () => {
            expect(withoutAnonymousPageViews).toEqual({
                notExpression: {
                    filter: { fieldName: "contentType", stringFilter: { matchType: "EXACT", value: "anonymous" } },
                },
            });
        });
    });
});
