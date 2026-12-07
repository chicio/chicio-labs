import { describe, it, expect } from "vitest";
import { allOf, exactMatch, onProductionHosts, withoutAnonymousPageViews } from "./report-filters";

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

    describe("onProductionHosts", () => {
        it("keeps only the host names of the production site, so Test Traffic is left out", () => {
            expect(onProductionHosts).toEqual({
                filter: {
                    fieldName: "hostName",
                    inListFilter: { values: ["www.fabrizioduroni.it", "fabrizioduroni.it"] },
                },
            });
        });
    });

    describe("allOf", () => {
        it("requires every expression to hold", () => {
            expect(allOf(onProductionHosts, withoutAnonymousPageViews)).toEqual({
                andGroup: { expressions: [onProductionHosts, withoutAnonymousPageViews] },
            });
        });
    });
});
