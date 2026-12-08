import { describe, it, expect } from "vitest";
import { monthReportSpecs, REPORT_ROW_LIMIT, toArchiveRequest } from "./archive-reports";

describe("archive-reports", () => {
    describe("monthReportSpecs", () => {
        it("asks for the four totals with no dimension", () => {
            expect(monthReportSpecs().totals).toEqual({
                dimensions: [],
                metrics: ["screenPageViews", "totalUsers", "sessions", "eventCount"],
            });
        });

        it("splits the days by event name, content type and host name, to tell agents and Test Traffic apart", () => {
            expect(monthReportSpecs().daily).toEqual({
                dimensions: ["date", "eventName", "contentType", "hostName"],
                metrics: ["screenPageViews", "sessions", "eventCount"],
            });
        });

        it("asks for every page path by content type and host name, with no filter", () => {
            expect(monthReportSpecs().pages).toEqual({
                dimensions: ["pagePath", "contentType", "hostName"],
                metrics: ["screenPageViews"],
            });
        });

        it("reports Agent Fetches per page path, only for agent_fetch events", () => {
            expect(monthReportSpecs().pageAgentFetches).toEqual({
                dimensions: ["pagePath"],
                metrics: ["eventCount"],
                dimensionFilter: {
                    filter: { fieldName: "eventName", stringFilter: { matchType: "EXACT", value: "agent_fetch" } },
                },
            });
        });

        it("breaks users down by the four dimensions, agents filtered by markdown or agent_fetch", () => {
            const { breakdowns } = monthReportSpecs();

            expect(Object.keys(breakdowns)).toEqual(["continent", "deviceCategory", "browser", "operatingSystem"]);
            expect(breakdowns.browser.agents).toEqual({
                dimensions: ["browser", "hostName"],
                metrics: ["totalUsers"],
                dimensionFilter: {
                    orGroup: {
                        expressions: [
                            {
                                filter: {
                                    fieldName: "contentType",
                                    stringFilter: { matchType: "EXACT", value: "markdown" },
                                },
                            },
                            {
                                filter: {
                                    fieldName: "eventName",
                                    stringFilter: { matchType: "EXACT", value: "agent_fetch" },
                                },
                            },
                        ],
                    },
                },
            });
        });

        it("carries the host name last on every breakdown, people and agents", () => {
            Object.values(monthReportSpecs().breakdowns).forEach(({ people, agents }) => {
                expect(people.dimensions.at(-1)).toBe("hostName");
                expect(agents.dimensions.at(-1)).toBe("hostName");
            });
        });

        it("keeps the totals raw, with no host name, so Test Traffic stays in GA4's own figure", () => {
            expect(monthReportSpecs().totals.dimensions).toEqual([]);
        });

        it("defines people as everything that is not an agent event", () => {
            const { breakdowns } = monthReportSpecs();

            expect(breakdowns.continent.people.dimensionFilter).toEqual({
                notExpression: breakdowns.continent.agents.dimensionFilter,
            });
        });

        it("reports Agent Fetches by family and purpose, only for agent_fetch events", () => {
            expect(monthReportSpecs().agentFetches).toEqual({
                dimensions: ["customEvent:agent_family", "customEvent:agent_purpose"],
                metrics: ["eventCount"],
                dimensionFilter: {
                    filter: { fieldName: "eventName", stringFilter: { matchType: "EXACT", value: "agent_fetch" } },
                },
            });
        });
    });

    describe("toArchiveRequest", () => {
        it("pins the date range to the month, lists names and sets the row limit", () => {
            expect(toArchiveRequest(monthReportSpecs().daily, "2026-02")).toEqual({
                dateRanges: [{ startDate: "2026-02-01", endDate: "2026-02-28" }],
                dimensions: [{ name: "date" }, { name: "eventName" }, { name: "contentType" }, { name: "hostName" }],
                metrics: [{ name: "screenPageViews" }, { name: "sessions" }, { name: "eventCount" }],
                limit: REPORT_ROW_LIMIT,
            });
        });

        it("carries the filter only when the spec has one", () => {
            const { totals, agentFetches } = monthReportSpecs();

            expect(toArchiveRequest(totals, "2026-02")).not.toHaveProperty("dimensionFilter");
            expect(toArchiveRequest(agentFetches, "2026-02").dimensionFilter).toEqual(agentFetches.dimensionFilter);
        });
    });
});
