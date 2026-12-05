"use client";

import { FC } from "react";
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { chartTheme } from "@/types/configuration/chart-theme";
import type { AgentPurpose } from "@/types/configuration/agent-fetch";
import type { AgentFamilyShare } from "@/types/content/analytics-stats";
import { AgentFamiliesTooltip, type AgentFamilyBar } from "./agent-families-tooltip";

interface AgentFamiliesChartProps {
    data: AgentFamilyShare[];
}

const MIN_CHART_HEIGHT = 220;
const ROW_HEIGHT = 40;
const CATEGORY_AXIS_WIDTH = 150;

const purposes: { purpose: AgentPurpose; label: string; color: string }[] = [
    { purpose: "user", label: "On behalf of a person", color: chartTheme.series[0] },
    { purpose: "search", label: "AI search index", color: chartTheme.series[1] },
    { purpose: "training", label: "Training data", color: chartTheme.series[2] },
    { purpose: "tool", label: "Generic tool", color: chartTheme.series[3] },
];

export const AgentFamiliesChart: FC<AgentFamiliesChartProps> = ({ data }) => {
    if (data.length === 0) {
        return <p className="text-secondary">No Agent Fetches have been recorded in this period yet.</p>;
    }

    const total = data.reduce((sum, entry) => sum + entry.fetches, 0);
    const bars: AgentFamilyBar[] = data.map((entry) => {
        const purpose = purposes.find((candidate) => candidate.purpose === entry.purpose) ?? purposes[3];

        return {
            family: entry.family,
            fetches: entry.fetches,
            share: Math.round((entry.fetches / total) * 100),
            purposeLabel: purpose.label,
            color: purpose.color,
        };
    });
    const chartHeight = Math.max(MIN_CHART_HEIGHT, bars.length * ROW_HEIGHT);

    return (
        <div className="flex flex-col gap-4">
            <div className="w-full" style={{ height: chartHeight }}>
                <ResponsiveContainer
                    width={"100%"}
                    height={"100%"}
                    initialDimension={{ width: 320, height: chartHeight }}
                >
                    <BarChart data={bars} layout="vertical">
                        <XAxis
                            type="number"
                            unit="%"
                            domain={[0, 100]}
                            tick={{ fill: chartTheme.axis.tickColor, fontSize: chartTheme.axis.tickFontSize }}
                            tickLine={false}
                            axisLine={{ stroke: chartTheme.axis.lineColor }}
                        />
                        <YAxis
                            dataKey="family"
                            type="category"
                            width={CATEGORY_AXIS_WIDTH}
                            interval={0}
                            tick={{ fill: chartTheme.axis.tickColor, fontSize: chartTheme.axis.tickFontSize }}
                            tickLine={false}
                            axisLine={{ stroke: chartTheme.axis.lineColor }}
                        />
                        <Tooltip content={<AgentFamiliesTooltip />} cursor={{ fill: chartTheme.cursorFill }} />
                        <Bar dataKey="share" name="Share (%)" radius={[0, 6, 6, 0]}>
                            {bars.map((bar) => (
                                <Cell key={bar.family} fill={bar.color} />
                            ))}
                        </Bar>
                    </BarChart>
                </ResponsiveContainer>
            </div>
            <ul className="flex list-none flex-wrap gap-x-5 gap-y-2 p-0">
                {purposes.map((entry) => (
                    <li key={entry.purpose} className="flex items-center gap-2">
                        <span
                            className="inline-block h-2.5 w-2.5 flex-none rounded-full"
                            style={{ backgroundColor: entry.color }}
                        />
                        <span className="text-text text-sm">{entry.label}</span>
                    </li>
                ))}
            </ul>
        </div>
    );
};
