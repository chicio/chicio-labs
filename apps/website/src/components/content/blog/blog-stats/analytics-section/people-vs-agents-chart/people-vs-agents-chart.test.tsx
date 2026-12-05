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

        it("renders a line chart with no bars", () => {
            const { container } = render(
                <PeopleVsAgentsChart
                    data={{
                        granularity: "month",
                        points: [
                            { bucket: "202604", people: 280, agents: null },
                            { bucket: "202605", people: 300, agents: 20 },
                        ],
                    }}
                />,
            );

            expect(container.querySelector(".recharts-line")).toBeInTheDocument();
            expect(container.querySelector(".recharts-bar")).not.toBeInTheDocument();
        });

        it("says no traffic has been recorded when the period has no points", () => {
            render(<PeopleVsAgentsChart data={{ granularity: "week", points: [] }} />);

            expect(screen.getByText("No traffic has been recorded in this period yet.")).toBeInTheDocument();
        });
    });
});
