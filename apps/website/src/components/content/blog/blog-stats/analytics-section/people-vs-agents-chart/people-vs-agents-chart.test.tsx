import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { PeopleVsAgentsChart } from "./index";

describe("PeopleVsAgentsChart", () => {
    describe("render", () => {
        it("renders the recharts responsive container when there are points", () => {
            const { container } = render(
                <PeopleVsAgentsChart
                    data={{ granularity: "month", points: [{ bucket: "202611", people: 300, agents: 20 }] }}
                />,
            );

            expect(container.querySelector(".recharts-responsive-container")).toBeInTheDocument();
        });

        it("says no AI agent traffic has been recorded when the period has no points", () => {
            render(<PeopleVsAgentsChart data={{ granularity: "week", points: [] }} />);

            expect(screen.getByText("No AI agent traffic has been recorded in this period yet.")).toBeInTheDocument();
        });
    });
});
