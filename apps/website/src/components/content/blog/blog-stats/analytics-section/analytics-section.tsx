"use client";

import { FC } from "react";
import { StatCard } from "matrix-design-system";
import { ChartPanel } from "matrix-design-system/chart";
import { formatAnalyticsDate, formatAnalyticsMonth } from "@/lib/blog-stats/format-month";
import type { AgentAnalytics, AllTimeAnalytics, AnalyticsStats } from "@/types/content/analytics-stats";
import { ContinentChart } from "./continent-chart";
import { DeviceChart } from "./device-chart";
import { BrowserChart } from "./browser-chart";
import { OsChart } from "./os-chart";
import { ViewsOverTimeChart } from "./views-over-time-chart";
import { PeopleVsAgentsChart } from "./people-vs-agents-chart";
import { AgentFamiliesChart } from "./agent-families-chart";
import { PeriodChartPanel } from "./period-chart-panel";
import { TopPostsList } from "./top-posts-list";

interface AnalyticsSectionProps {
    allTime: AllTimeAnalytics;
    ga4: AnalyticsStats | null;
    agents: AgentAnalytics | null;
}

const TWO_COLUMN_GRID = "grid gap-5 [grid-template-columns:repeat(auto-fit,minmax(320px,1fr))]";
const COOKIE_COUNT_NOTE = "Since June 2026 only visitors who accept cookies are counted.";

export const AnalyticsSection: FC<AnalyticsSectionProps> = ({ allTime, ga4, agents }) => {
    const { totals, byContinent, byDevice, historicalWindow, hasGa4, pageViewsTimeline } = allTime;
    const estimateNote = hasGa4
        ? `Totals combine live GA4 data with estimated Universal Analytics traffic (${historicalWindow.start} – ${historicalWindow.end}). Users and sessions are approximate — Universal Analytics and GA4 count them differently. Page views, users and sessions include AI agents (Agent Fetches).`
        : `Totals are estimated from Universal Analytics (${historicalWindow.start} – ${historicalWindow.end}); live analytics is not configured yet.`;
    const sinceLabel = ga4 && ga4.since !== "" ? formatAnalyticsMonth(ga4.since) : "";
    const viewsNote = `Page views, monthly (weekly over the last 3 months), AI agents included. The dashed line before 2022 is an estimated distribution of the archived Universal Analytics total (${historicalWindow.start} – ${historicalWindow.end}); the solid line is live GA4 data${sinceLabel !== "" ? ` since ${sinceLabel}` : ""}. ${COOKIE_COUNT_NOTE}`;
    const agentsSince = agents?.peopleVsAgents.all.points.find((point) => point.agents !== null)?.bucket;
    const peopleVsAgentsNote = `Page views split into people and AI agents, starting with GA4${sinceLabel !== "" ? ` in ${sinceLabel}` : ""}. AI agents are counted${agentsSince ? ` since ${formatAnalyticsMonth(agentsSince)}` : " from the first AI agent visit on"}. ${COOKIE_COUNT_NOTE}`;
    const families = agents?.families ?? null;
    const familiesNote =
        families === null || families.since === ""
            ? "Each Agent Family's share of Agent Fetches, coloured by purpose. No Agent Fetch has been recorded by family yet."
            : `Each Agent Family's share of Agent Fetches, coloured by purpose. Counted since ${formatAnalyticsDate(families.since)}, the first day Agent Fetches were recorded by family.`;
    const agentAudienceNote = agents ? " AI agents appear as one entry." : "";
    const topPostsNote = `Most-read posts${sinceLabel !== "" ? ` since ${sinceLabel}` : ""} (live GA4). Pre-2022 Universal Analytics per-post data was not preserved, so older classics aren't counted.`;

    return (
        <div className="mt-12 flex flex-col gap-5">
            <div>
                <h2>Traffic</h2>
                <p className="mb-4">{estimateNote}</p>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    <StatCard value={totals.pageViews.toLocaleString("en-US")} label="Page views" />
                    <StatCard value={totals.users.toLocaleString("en-US")} label="Users" />
                    <StatCard value={totals.sessions.toLocaleString("en-US")} label="Sessions" />
                </div>
            </div>
            <div className={TWO_COLUMN_GRID}>
                <ChartPanel title="Users by continent" description={`Where readers connect from.${agentAudienceNote}`}>
                    <ContinentChart data={byContinent} />
                </ChartPanel>
                <ChartPanel title="Users by device" description={`How readers browse the blog.${agentAudienceNote}`}>
                    <DeviceChart data={byDevice} />
                </ChartPanel>
            </div>
            <PeriodChartPanel
                title="Views over time"
                description={viewsNote}
                allLabel="All time"
                byPeriod={pageViewsTimeline}
                chart={ViewsOverTimeChart}
                selectable={hasGa4}
            />
            {ga4 && agents === null && (
                <p className="text-secondary">The AI agent charts are not available right now.</p>
            )}
            {agents && (
                <>
                    <PeriodChartPanel
                        title="People vs AI agents"
                        description={peopleVsAgentsNote}
                        allLabel="All"
                        byPeriod={agents.peopleVsAgents}
                        chart={PeopleVsAgentsChart}
                    />
                    {families ? (
                        <PeriodChartPanel
                            title="AI agents by family"
                            description={familiesNote}
                            allLabel="All"
                            byPeriod={families.byPeriod}
                            chart={AgentFamiliesChart}
                        />
                    ) : (
                        <p className="text-secondary">The AI agents by family chart is not available right now.</p>
                    )}
                </>
            )}
            {ga4 && (
                <>
                    <div className={TWO_COLUMN_GRID}>
                        <ChartPanel title="Users by browser" description="The browsers readers use (GA4).">
                            <BrowserChart data={ga4.byBrowser} />
                        </ChartPanel>
                        <ChartPanel title="Users by OS" description="The operating systems readers use (GA4).">
                            <OsChart data={ga4.byOs} />
                        </ChartPanel>
                    </div>
                    <ChartPanel title="Top posts by views" description={topPostsNote}>
                        <TopPostsList data={ga4.topPosts} />
                    </ChartPanel>
                </>
            )}
        </div>
    );
};
