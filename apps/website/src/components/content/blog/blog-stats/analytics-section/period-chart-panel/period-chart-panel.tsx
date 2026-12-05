"use client";

import { ComponentType } from "react";
import { SegmentedControl } from "matrix-design-system";
import { ChartPanel } from "matrix-design-system/chart";
import type { ByPeriod } from "@/types/content/analytics-stats";
import { usePeriodChartPanelStore } from "./use-period-chart-panel-store";

interface PeriodChartPanelProps<Data> {
    title: string;
    description: string;
    allLabel: string;
    byPeriod: ByPeriod<Data>;
    chart: ComponentType<{ data: Data }>;
    selectable?: boolean;
}

export const PeriodChartPanel = <Data,>({
    title,
    description,
    allLabel,
    byPeriod,
    chart: Chart,
    selectable = true,
}: PeriodChartPanelProps<Data>) => {
    const { state, effects } = usePeriodChartPanelStore();
    const { period } = state;
    const { setPeriod } = effects;
    const options = [
        { label: allLabel, value: "all" as const },
        { label: "12 months", value: "12m" as const },
        { label: "3 months", value: "3m" as const },
    ];

    return (
        <ChartPanel title={title} description={description}>
            {selectable && (
                <div className="mb-5 flex justify-center">
                    <SegmentedControl options={options} value={period} onChange={setPeriod} />
                </div>
            )}
            <Chart key={period} data={byPeriod[period]} />
        </ChartPanel>
    );
};
