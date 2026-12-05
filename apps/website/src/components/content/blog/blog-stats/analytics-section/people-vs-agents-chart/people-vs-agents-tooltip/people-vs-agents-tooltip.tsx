import { FC } from "react";
import type { TooltipContentProps } from "recharts";
import { formatAnalyticsWeek, formatShortAnalyticsMonth } from "@/lib/blog-stats/format-month";
import type { BucketGranularity, PeopleVsAgentsPoint } from "@/types/content/analytics-stats";

interface PeopleVsAgentsTooltipProps extends Partial<TooltipContentProps> {
    granularity: BucketGranularity;
}

export const PeopleVsAgentsTooltip: FC<PeopleVsAgentsTooltipProps> = ({ active, payload, granularity }) => {
    const point = payload?.[0]?.payload as PeopleVsAgentsPoint | undefined;

    if (!active || !point) {
        return null;
    }

    const { people, agents } = point;
    const total = people + (agents ?? 0);
    const agentShare = agents !== null && total > 0 ? Math.round((agents / total) * 100) : 0;
    const label = granularity === "week" ? formatAnalyticsWeek(point.bucket) : formatShortAnalyticsMonth(point.bucket);

    return (
        <div
            style={{
                background: "var(--color-primary-dark)",
                color: "var(--color-accent)",
                border: "1px solid var(--color-accent)",
                borderRadius: "8px",
                padding: "8px",
            }}
        >
            <strong>{label}</strong>
            <div>People: {people.toLocaleString("en-US")}</div>
            {agents !== null && (
                <>
                    <div>AI agents: {agents.toLocaleString("en-US")}</div>
                    <div>AI agents share: {agentShare}%</div>
                </>
            )}
        </div>
    );
};
