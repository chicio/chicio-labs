"use client";

import type { StateStore } from "matrix-component-store";

export interface DonutDatum {
    label: string;
    value: number;
}

interface DonutLegendEntry {
    label: string;
    share: string;
}

interface DonutChartState {
    legend: DonutLegendEntry[];
}

const ZERO_SHARE = "0.00";

const formatShare = (value: number, total: number): string => {
    if (total <= 0 || value <= 0) {
        return `${ZERO_SHARE}%`;
    }

    const share = ((value / total) * 100).toFixed(2);

    return share === ZERO_SHARE ? "<0.01%" : `${share}%`;
};

export const useDonutChartStore = (data: DonutDatum[]): StateStore<DonutChartState> => {
    const total = data.reduce((sum, entry) => sum + entry.value, 0);
    const legend = data.map((entry) => ({ label: entry.label, share: formatShare(entry.value, total) }));

    return { state: { legend } };
};
