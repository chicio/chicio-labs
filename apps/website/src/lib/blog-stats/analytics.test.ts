import { describe, it, expect, beforeEach, vi } from "vitest";

const { mockRunReport, mockGetPosts, mockReadAnalyticsConfig } = vi.hoisted(() => ({
    mockRunReport: vi.fn(),
    mockGetPosts: vi.fn(),
    mockReadAnalyticsConfig: vi.fn(),
}));

vi.mock("@google-analytics/data", () => ({
    BetaAnalyticsDataClient: vi.fn().mockImplementation(function (this: unknown) {
        return { runReport: mockRunReport };
    }),
}));

vi.mock("@/lib/content/posts/posts", () => ({
    posts: { list: mockGetPosts },
}));

vi.mock("./analytics-config", () => ({
    readAnalyticsConfig: mockReadAnalyticsConfig,
}));

import { agentFetchParams } from "@/types/configuration/agent-fetch";
import {
    aggregateTopPosts,
    getAnalyticsData,
    getAnalyticsStats,
    mapDimensionCounts,
    mapReportsToAnalyticsStats,
    normalizePostPathKey,
    mapTotals,
    mapViewsPerMonth,
    mapViewsPerWeek,
} from "./analytics";
import { HISTORICAL_ANALYTICS } from "./historical-analytics";

const onProductionHostsFilter = {
    filter: {
        fieldName: "hostName",
        inListFilter: { values: ["www.fabrizioduroni.it", "fabrizioduroni.it"] },
    },
};

describe("analytics", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockGetPosts.mockReturnValue([]);
        vi.spyOn(console, "error").mockImplementation(() => {});
    });

    describe("getAnalyticsStats", () => {
        it("attempts the fetch even without config and fails open to null (no stub guard)", async () => {
            mockReadAnalyticsConfig.mockReturnValue(null);
            mockRunReport.mockRejectedValue(new Error("no credentials"));

            expect(await getAnalyticsStats()).toBeNull();
            expect(mockRunReport).toHaveBeenCalled();
        });

        it("fails open (returns null) when the GA client throws", async () => {
            mockReadAnalyticsConfig.mockReturnValue({
                propertyId: "123456",
                clientEmail: "sa@example.com",
                privateKey: "key",
            });
            mockRunReport.mockRejectedValue(new Error("GA is down"));

            expect(await getAnalyticsStats()).toBeNull();
        });

        it("fails open (returns null) when any report throws partway through", async () => {
            mockReadAnalyticsConfig.mockReturnValue({
                propertyId: "123456",
                clientEmail: "sa@example.com",
                privateKey: "key",
            });
            mockRunReport
                .mockResolvedValueOnce([{ rows: [{ metricValues: [{ value: "1" }] }] }])
                .mockRejectedValueOnce(new Error("second report failed"));

            expect(await getAnalyticsStats()).toBeNull();
        });
    });

    describe("getAnalyticsData", () => {
        it("returns the historical estimate alone when GA4 is unavailable", async () => {
            mockReadAnalyticsConfig.mockReturnValue(null);
            mockRunReport.mockRejectedValue(new Error("no credentials"));

            const { allTime, ga4 } = await getAnalyticsData();

            expect(ga4).toBeNull();
            expect(allTime.hasGa4).toBe(false);
            expect(allTime.totals).toEqual(HISTORICAL_ANALYTICS.totals);
        });

        it("merges GA4 into the all-time view when GA4 is available", async () => {
            mockReadAnalyticsConfig.mockReturnValue({
                propertyId: "123456",
                clientEmail: "sa@example.com",
                privateKey: "key",
            });
            mockRunReport.mockResolvedValue([
                { rows: [{ metricValues: [{ value: "10" }, { value: "8" }, { value: "9" }] }] },
            ]);

            const { allTime, ga4 } = await getAnalyticsData();

            expect(ga4).not.toBeNull();
            expect(allTime.hasGa4).toBe(true);
            expect(allTime.totals.pageViews).toBe(HISTORICAL_ANALYTICS.totals.pageViews + 10);
        });

        describe("agent reports", () => {
            const today = new Date("2026-12-05T12:00:00Z");
            const config = { propertyId: "123456", clientEmail: "sa@example.com", privateKey: "key" };
            type Request = { dimensionFilter?: unknown; dimensions?: { name: string }[]; metrics?: { name: string }[] };

            const isAgentRequest = (request: Request) => {
                const filter = JSON.stringify(request.dimensionFilter ?? null);

                return filter.includes("agent_fetch") || filter.includes("markdown");
            };
            const peopleRows = (request: Request) => {
                if (request.dimensions?.[0]?.name === "yearMonth") {
                    return [{ dimensionValues: [{ value: "202611" }], metricValues: [{ value: "100" }] }];
                }

                return request.metrics?.length === 2
                    ? [{ metricValues: [{ value: "50" }, { value: "60" }] }]
                    : [{ metricValues: [{ value: "100" }] }];
            };

            beforeEach(() => {
                mockReadAnalyticsConfig.mockReturnValue(config);
            });

            it("adds Agent Fetches to the page views and exposes the agent charts", async () => {
                mockRunReport.mockImplementation(async (request: Request) => {
                    if (!isAgentRequest(request)) {
                        return [{ rows: peopleRows(request) }];
                    }

                    if (request.dimensions?.[1]?.name === "eventName" && request.dimensions[0].name === "yearMonth") {
                        return [
                            {
                                rows: [
                                    {
                                        dimensionValues: [{ value: "202611" }, { value: "page_view" }],
                                        metricValues: [{ value: "10" }],
                                    },
                                    {
                                        dimensionValues: [{ value: "202611" }, { value: "agent_fetch" }],
                                        metricValues: [{ value: "5" }],
                                    },
                                ],
                            },
                        ];
                    }

                    return [{ rows: [] }];
                });

                const { ga4, agents } = await getAnalyticsData(today);

                expect(ga4?.totals.pageViews).toBe(100 + 5);
                expect(ga4?.viewsPerMonth).toEqual([{ month: "202611", views: 105 }]);
                expect(agents?.peopleVsAgents["12m"].points.find((point) => point.bucket === "202611")).toEqual({
                    bucket: "202611",
                    people: 90,
                    agents: 15,
                });
            });

            it("keeps the people stats and hides the agent charts when the agent reports fail", async () => {
                mockRunReport.mockImplementation(async (request: Request) => {
                    if (isAgentRequest(request)) {
                        throw new Error("custom dimension not registered");
                    }

                    return [{ rows: peopleRows(request) }];
                });

                const { ga4, agents, allTime } = await getAnalyticsData(today);

                expect(agents).toBeNull();
                expect(ga4?.totals).toEqual({ pageViews: 100, users: 50, sessions: 60 });
                expect(allTime.hasGa4).toBe(true);
            });

            it("keeps the agent charts and hides only the family chart when the family dimensions are missing", async () => {
                mockRunReport.mockImplementation(async (request: Request) => {
                    if (request.dimensions?.some((dimension) => dimension.name.startsWith("customEvent:"))) {
                        throw new Error("custom dimension not registered");
                    }

                    return [{ rows: isAgentRequest(request) ? [] : peopleRows(request) }];
                });

                const { agents } = await getAnalyticsData(today);

                expect(agents).not.toBeNull();
                expect(agents?.families).toBeNull();
            });

            it("leaves Anonymous Page Views out of users, sessions and the four audiences, and keeps them in page views", async () => {
                mockRunReport.mockResolvedValue([{ rows: [] }]);

                await getAnalyticsData(today);

                const peopleCalls = mockRunReport.mock.calls
                    .map(([request]) => request as Request)
                    .filter((request) => !isAgentRequest(request));
                const notAnonymous = JSON.stringify({
                    andGroup: {
                        expressions: [
                            onProductionHostsFilter,
                            {
                                notExpression: {
                                    filter: {
                                        fieldName: "contentType",
                                        stringFilter: { matchType: "EXACT", value: "anonymous" },
                                    },
                                },
                            },
                        ],
                    },
                });
                const metricNames = (request: Request) => request.metrics?.map((metric) => metric.name);
                const visitorCalls = peopleCalls.filter((request) => metricNames(request)?.includes("sessions"));
                const audienceCalls = peopleCalls.filter((request) =>
                    ["continent", "deviceCategory", "browser", "operatingSystem"].includes(
                        request.dimensions?.[0]?.name ?? "",
                    ),
                );
                const viewCalls = peopleCalls.filter((request) => metricNames(request)?.includes("screenPageViews"));

                expect(visitorCalls).toHaveLength(1);
                expect(audienceCalls).toHaveLength(4);
                [...visitorCalls, ...audienceCalls].forEach((request) => {
                    expect(JSON.stringify(request.dimensionFilter)).toBe(notAnonymous);
                });
                expect(viewCalls.length).toBeGreaterThanOrEqual(4);
                viewCalls.forEach((request) => {
                    expect(JSON.stringify(request.dimensionFilter ?? null)).not.toContain("anonymous");
                });
            });

            it("keeps Test Traffic out of every people report by filtering to the production hosts", async () => {
                mockRunReport.mockResolvedValue([{ rows: [] }]);

                await getAnalyticsData(today);

                const peopleCalls = mockRunReport.mock.calls
                    .map(([request]) => request as Request)
                    .filter((request) => !isAgentRequest(request));

                expect(peopleCalls).toHaveLength(9);
                peopleCalls.forEach((request) => {
                    expect(JSON.stringify(request.dimensionFilter)).toContain(
                        JSON.stringify(onProductionHostsFilter),
                    );
                });
            });

            it("keeps the post path filter on the top posts report next to the production hosts", async () => {
                mockRunReport.mockResolvedValue([{ rows: [] }]);

                await getAnalyticsData(today);

                const topPostsCall = mockRunReport.mock.calls
                    .map(([request]) => request as Request)
                    .find((request) => request.dimensions?.[0]?.name === "pagePath" && !isAgentRequest(request));

                expect(JSON.stringify(topPostsCall?.dimensionFilter)).toContain("FULL_REGEXP");
                expect(JSON.stringify(topPostsCall?.dimensionFilter)).toContain(
                    JSON.stringify(onProductionHostsFilter),
                );
            });

            it("filters every agent report to agent events and the family reports to agent_fetch", async () => {
                mockRunReport.mockResolvedValue([{ rows: [] }]);

                await getAnalyticsData(today);

                const agentCalls = mockRunReport.mock.calls
                    .map(([request]) => request as Request)
                    .filter(isAgentRequest);
                const familyCalls = agentCalls.filter((request) =>
                    request.dimensions?.some((dimension) =>
                        [`customEvent:${agentFetchParams.agentFamily}`, "date"].includes(dimension.name),
                    ),
                );

                expect(agentCalls).toHaveLength(10);
                expect(familyCalls).toHaveLength(3);
                familyCalls.forEach((request) => {
                    expect(JSON.stringify(request.dimensionFilter)).toContain("agent_fetch");
                    expect(JSON.stringify(request.dimensionFilter)).not.toContain("markdown");
                });
                agentCalls
                    .filter((request) => !familyCalls.includes(request))
                    .forEach((request) => {
                        expect(JSON.stringify(request.dimensionFilter)).toContain("markdown");
                        expect(JSON.stringify(request.dimensionFilter)).toContain("agent_fetch");
                    });
            });
        });
    });

    describe("mapViewsPerWeek", () => {
        it("maps and sorts rows ascending by ISO week and drops rows with no week", () => {
            const rows = [
                { dimensionValues: [{ value: "202649" }], metricValues: [{ value: "30" }] },
                { dimensionValues: [{ value: "202648" }], metricValues: [{ value: "20" }] },
                { dimensionValues: [{ value: "" }], metricValues: [{ value: "9" }] },
            ];

            expect(mapViewsPerWeek(rows)).toEqual([
                { week: "202648", views: 20 },
                { week: "202649", views: 30 },
            ]);
            expect(mapViewsPerWeek(null)).toEqual([]);
        });
    });

    describe("mapTotals", () => {
        it("returns zeroed totals when rows are missing", () => {
            expect(mapTotals(null, null)).toEqual({ pageViews: 0, users: 0, sessions: 0 });
            expect(mapTotals(undefined, undefined)).toEqual({ pageViews: 0, users: 0, sessions: 0 });
            expect(mapTotals([], [])).toEqual({ pageViews: 0, users: 0, sessions: 0 });
        });

        it("takes the page views from the unfiltered report and users and sessions from the filtered one", () => {
            const pageViewsRows = [{ metricValues: [{ value: "1000" }] }];
            const visitorsRows = [{ metricValues: [{ value: "800" }, { value: "900" }] }];

            expect(mapTotals(pageViewsRows, visitorsRows)).toEqual({ pageViews: 1000, users: 800, sessions: 900 });
        });
    });

    describe("mapViewsPerMonth", () => {
        it("returns an empty array when rows are missing", () => {
            expect(mapViewsPerMonth(null)).toEqual([]);
        });

        it("maps and sorts rows ascending by month", () => {
            const rows = [
                { dimensionValues: [{ value: "202403" }], metricValues: [{ value: "50" }] },
                { dimensionValues: [{ value: "202401" }], metricValues: [{ value: "100" }] },
            ];

            expect(mapViewsPerMonth(rows)).toEqual([
                { month: "202401", views: 100 },
                { month: "202403", views: 50 },
            ]);
        });

        it("drops rows with no month dimension value", () => {
            const rows = [{ dimensionValues: [{ value: undefined }], metricValues: [{ value: "10" }] }];

            expect(mapViewsPerMonth(rows)).toEqual([]);
        });
    });

    describe("normalizePostPathKey", () => {
        it("reduces legacy and current URL schemes to the same canonical key", () => {
            expect(normalizePostPathKey("/blog/post/2022/01/02/react-hook")).toBe("2022/01/02/react-hook");
            expect(normalizePostPathKey("/2022/01/02/react-hook/")).toBe("2022/01/02/react-hook");
        });
    });

    describe("aggregateTopPosts", () => {
        const resolve = (map: Record<string, { title: string; url: string }>) => (key: string) => map[key] ?? null;

        it("sums views for one post across legacy + current paths, mapped to the current URL", () => {
            const rows = [
                { dimensionValues: [{ value: "/2022/01/02/react-hook/" }], metricValues: [{ value: "22556" }] },
                { dimensionValues: [{ value: "/blog/post/2022/01/02/react-hook" }], metricValues: [{ value: "521" }] },
                { dimensionValues: [{ value: "/2020/12/23/spring" }], metricValues: [{ value: "15579" }] },
            ];

            expect(
                aggregateTopPosts(
                    rows,
                    resolve({
                        "2022/01/02/react-hook": { title: "React hook", url: "/blog/post/2022/01/02/react-hook" },
                        "2020/12/23/spring": { title: "Spring", url: "/blog/post/2020/12/23/spring" },
                    }),
                ),
            ).toEqual([
                { path: "/blog/post/2022/01/02/react-hook", title: "React hook", views: 23077 },
                { path: "/blog/post/2020/12/23/spring", title: "Spring", views: 15579 },
            ]);
        });

        it("drops paths with no matching post and respects the limit", () => {
            const rows = [
                { dimensionValues: [{ value: "/2022/01/02/known" }], metricValues: [{ value: "10" }] },
                { dimensionValues: [{ value: "/2099/01/01/unknown" }], metricValues: [{ value: "99" }] },
            ];

            expect(
                aggregateTopPosts(
                    rows,
                    resolve({ "2022/01/02/known": { title: "Known", url: "/blog/post/2022/01/02/known" } }),
                    1,
                ),
            ).toEqual([{ path: "/blog/post/2022/01/02/known", title: "Known", views: 10 }]);
        });

        it("returns an empty array when rows are missing", () => {
            expect(aggregateTopPosts(undefined, () => null)).toEqual([]);
        });
    });

    describe("mapDimensionCounts", () => {
        it("maps dimension rows to label/users pairs, dropping empty labels", () => {
            const rows = [
                { dimensionValues: [{ value: "Europe" }], metricValues: [{ value: "27036" }] },
                { dimensionValues: [{ value: "" }], metricValues: [{ value: "5" }] },
            ];

            expect(mapDimensionCounts(rows)).toEqual([{ label: "Europe", users: 27036 }]);
        });

        it("applies the optional label normalizer", () => {
            const rows = [{ dimensionValues: [{ value: "(not set)" }], metricValues: [{ value: "12" }] }];
            const normalize = (label: string) => (label === "(not set)" ? "Unknown" : label);

            expect(mapDimensionCounts(rows, normalize)).toEqual([{ label: "Unknown", users: 12 }]);
        });
    });

    describe("mapReportsToAnalyticsStats", () => {
        it("wires totals, views-per-month, top posts, and dimension breakdowns from raw GA rows", () => {
            const pageViewsRows = [{ metricValues: [{ value: "1000" }] }];
            const visitorsRows = [{ metricValues: [{ value: "800" }, { value: "900" }] }];
            const viewsPerMonthRows = [
                { dimensionValues: [{ value: "202403" }], metricValues: [{ value: "50" }] },
                { dimensionValues: [{ value: "202401" }], metricValues: [{ value: "100" }] },
            ];
            const topPostsRows = [
                { dimensionValues: [{ value: "/blog/post/2024/01/01/my-post" }], metricValues: [{ value: "42" }] },
            ];
            const continentRows = [
                { dimensionValues: [{ value: "Europe" }], metricValues: [{ value: "10" }] },
                { dimensionValues: [{ value: "(not set)" }], metricValues: [{ value: "2" }] },
            ];
            const deviceRows = [{ dimensionValues: [{ value: "desktop" }], metricValues: [{ value: "7" }] }];
            const browserRows = [{ dimensionValues: [{ value: "Chrome" }], metricValues: [{ value: "6" }] }];
            const osRows = [{ dimensionValues: [{ value: "Macintosh" }], metricValues: [{ value: "4" }] }];
            const viewsPerWeekRows = [
                { dimensionValues: [{ value: "202649" }], metricValues: [{ value: "30" }] },
                { dimensionValues: [{ value: "202648" }], metricValues: [{ value: "20" }] },
            ];
            const resolvePost = (key: string) =>
                key === "2024/01/01/my-post" ? { title: "My Post", url: "/blog/post/2024/01/01/my-post" } : null;

            expect(
                mapReportsToAnalyticsStats(
                    pageViewsRows,
                    visitorsRows,
                    viewsPerMonthRows,
                    topPostsRows,
                    continentRows,
                    deviceRows,
                    browserRows,
                    osRows,
                    viewsPerWeekRows,
                    resolvePost,
                ),
            ).toEqual({
                totals: { pageViews: 1000, users: 800, sessions: 900 },
                viewsPerMonth: [
                    { month: "202401", views: 100 },
                    { month: "202403", views: 50 },
                ],
                viewsPerWeek: [
                    { week: "202648", views: 20 },
                    { week: "202649", views: 30 },
                ],
                topPosts: [{ path: "/blog/post/2024/01/01/my-post", title: "My Post", views: 42 }],
                byContinent: [
                    { label: "Europe", users: 10 },
                    { label: "Unknown", users: 2 },
                ],
                byDevice: [{ label: "desktop", users: 7 }],
                byBrowser: [{ label: "Chrome", users: 6 }],
                byOs: [{ label: "Macintosh", users: 4 }],
                since: "202401",
            });
        });

        it("returns zeroed totals, empty arrays, and an empty since when every report is empty", () => {
            expect(
                mapReportsToAnalyticsStats(null, null, null, null, null, null, null, null, null, () => null),
            ).toEqual({
                totals: { pageViews: 0, users: 0, sessions: 0 },
                viewsPerMonth: [],
                viewsPerWeek: [],
                topPosts: [],
                byContinent: [],
                byDevice: [],
                byBrowser: [],
                byOs: [],
                since: "",
            });
        });
    });
});
