import { useState } from "react";
import type { ComponentStore } from "matrix-component-store";
import type { StatsPeriod } from "@/types/content/analytics-stats";

interface PeriodChartPanelState {
    period: StatsPeriod;
}

interface PeriodChartPanelEffects {
    setPeriod: (period: StatsPeriod) => void;
}

export const usePeriodChartPanelStore = (): ComponentStore<PeriodChartPanelState, PeriodChartPanelEffects> => {
    const [period, setPeriod] = useState<StatsPeriod>("all");

    return { state: { period }, effects: { setPeriod } };
};
