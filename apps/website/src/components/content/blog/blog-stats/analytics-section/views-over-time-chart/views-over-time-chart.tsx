"use client";

import { FC, ReactNode } from "react";
import { Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChartTooltip } from "matrix-design-system/chart";
import { formatAnalyticsWeek, formatShortAnalyticsMonth } from "@/lib/blog-stats/format-month";
import { chartTheme } from "@/types/configuration/chart-theme";
import type { PeriodSeries, ViewsPoint } from "@/types/content/analytics-stats";

interface ViewsOverTimeChartProps {
    data: PeriodSeries<ViewsPoint>;
}

const formatMonthTooltip = (label: ReactNode): string =>
    typeof label === "string" ? formatShortAnalyticsMonth(label) : String(label ?? "");

const formatWeekTooltip = (label: ReactNode): string =>
    typeof label === "string" ? formatAnalyticsWeek(label) : String(label ?? "");

export const ViewsOverTimeChart: FC<ViewsOverTimeChartProps> = ({ data }) => {
    const { granularity, points } = data;
    const hasEstimate = points.some((point) => point.estimated !== null);

    return (
        <div className="h-100 w-full">
            <ResponsiveContainer width={"100%"} height={"100%"} initialDimension={{ width: 320, height: 300 }}>
                <LineChart data={points}>
                    <XAxis
                        dataKey="bucket"
                        tickFormatter={granularity === "week" ? formatAnalyticsWeek : formatShortAnalyticsMonth}
                        minTickGap={28}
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
                        content={<ChartTooltip labelPrefix="" />}
                        labelFormatter={granularity === "week" ? formatWeekTooltip : formatMonthTooltip}
                        cursor={{ stroke: chartTheme.cursorStroke, strokeWidth: 1 }}
                    />
                    <Legend />
                    {hasEstimate && (
                        <Line
                            type="monotone"
                            dataKey="estimated"
                            name="Estimated (pre-2022)"
                            stroke="#00CC33"
                            strokeWidth={2}
                            strokeDasharray="6 6"
                            dot={false}
                            connectNulls
                        />
                    )}
                    <Line
                        type="monotone"
                        dataKey="live"
                        name="Views (GA4)"
                        stroke="#00FF41"
                        strokeWidth={2.5}
                        dot={false}
                        connectNulls
                    />
                </LineChart>
            </ResponsiveContainer>
        </div>
    );
};
