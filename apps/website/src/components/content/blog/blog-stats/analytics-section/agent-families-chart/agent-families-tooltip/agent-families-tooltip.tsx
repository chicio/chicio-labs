import { FC } from "react";
import type { TooltipContentProps } from "recharts";

export interface AgentFamilyBar {
    family: string;
    fetches: number;
    share: number;
    purposeLabel: string;
    color: string;
}

export const AgentFamiliesTooltip: FC<Partial<TooltipContentProps>> = ({ active, payload }) => {
    const bar = payload?.[0]?.payload as AgentFamilyBar | undefined;

    if (!active || !bar) {
        return null;
    }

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
            <strong>{bar.family}</strong>
            <div>{bar.purposeLabel}</div>
            <div>Agent Fetches: {bar.fetches.toLocaleString("en-US")}</div>
            <div>Share: {bar.share}%</div>
        </div>
    );
};
