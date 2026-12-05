"use client";

import { FC } from "react";
import { Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatAnalyticsWeek, formatShortAnalyticsMonth } from "@/lib/blog-stats/format-month";
import { chartTheme } from "@/types/configuration/chart-theme";
import type { PeopleVsAgentsPoint, PeriodSeries } from "@/types/content/analytics-stats";
import { PeopleVsAgentsTooltip } from "./people-vs-agents-tooltip";

interface PeopleVsAgentsChartProps {
    data: PeriodSeries<PeopleVsAgentsPoint>;
}

export const PeopleVsAgentsChart: FC<PeopleVsAgentsChartProps> = ({ data }) => {
    const { granularity, points } = data;

    if (points.length === 0) {
        return <p className="text-secondary">No traffic has been recorded in this period yet.</p>;
    }

    return (
        <div className="h-100 w-full">
            <ResponsiveContainer width={"100%"} height={"100%"} initialDimension={{ width: 320, height: 300 }}>
                <LineChart data={points}>
                    <XAxis
                        dataKey="bucket"
                        tickFormatter={granularity === "week" ? formatAnalyticsWeek : formatShortAnalyticsMonth}
                        minTickGap={20}
                        tick={{ fill: chartTheme.axis.tickColor, fontSize: chartTheme.axis.tickFontSize }}
                        tickLine={false}
                        axisLine={{ stroke: chartTheme.axis.lineColor }}
                    />
                    <YAxis
                        allowDecimals={false}
                        tick={{ fill: chartTheme.axis.tickColor, fontSize: chartTheme.axis.tickFontSize }}
                        tickLine={false}
                        axisLine={{ stroke: chartTheme.axis.lineColor }}
                    />
                    <Tooltip
                        content={<PeopleVsAgentsTooltip granularity={granularity} />}
                        cursor={{ stroke: chartTheme.cursorStroke, strokeWidth: 1 }}
                    />
                    <Legend />
                    <Line
                        type="monotone"
                        dataKey="people"
                        name="People"
                        stroke={chartTheme.series[0]}
                        strokeWidth={2}
                        dot={false}
                    />
                    <Line
                        type="monotone"
                        dataKey="agents"
                        name="AI agents"
                        stroke={chartTheme.series[1]}
                        strokeWidth={2}
                        dot={false}
                    />
                </LineChart>
            </ResponsiveContainer>
        </div>
    );
};
