import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { AgentFamiliesChart } from "./index";

describe("AgentFamiliesChart", () => {
    describe("render", () => {
        it("renders the bars and a legend with the four purposes", () => {
            const { container } = render(
                <AgentFamiliesChart
                    data={[
                        { family: "ClaudeBot", purpose: "training", fetches: 3 },
                        { family: "curl", purpose: "tool", fetches: 1 },
                    ]}
                />,
            );

            expect(container.querySelector(".recharts-responsive-container")).toBeInTheDocument();
            ["On behalf of a person", "AI search index", "Training data", "Generic tool"].forEach((label) => {
                expect(screen.getByText(label)).toBeInTheDocument();
            });
        });

        it("says no Agent Fetches have been recorded when the period has none", () => {
            render(<AgentFamiliesChart data={[]} />);

            expect(screen.getByText("No Agent Fetches have been recorded in this period yet.")).toBeInTheDocument();
        });
    });
});
