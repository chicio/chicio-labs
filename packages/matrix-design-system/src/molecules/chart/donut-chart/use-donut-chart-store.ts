"use client";

import type { StateStore } from "matrix-component-store";
import { buildDonutLegend, type DonutDatum, type DonutLegendEntry } from "./donut-legend";

interface DonutChartState {
    legend: DonutLegendEntry[];
}

export const useDonutChartStore = (data: DonutDatum[]): StateStore<DonutChartState> => {
    const legend = buildDonutLegend(data);

    return { state: { legend } };
};
