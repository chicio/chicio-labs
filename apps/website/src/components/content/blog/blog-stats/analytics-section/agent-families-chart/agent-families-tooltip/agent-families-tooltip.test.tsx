import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import type { TooltipContentProps } from "recharts";
import { AgentFamiliesTooltip } from "./index";

const payload = [
    {
        payload: { family: "ClaudeBot", fetches: 1234, share: 75, purposeLabel: "Training data", color: "#ffb703" },
    },
] as unknown as TooltipContentProps["payload"];

describe("AgentFamiliesTooltip", () => {
    describe("render", () => {
        it("shows the family, its purpose, its fetches and its share", () => {
            render(<AgentFamiliesTooltip active payload={payload} />);

            expect(screen.getByText("ClaudeBot")).toBeInTheDocument();
            expect(screen.getByText("Training data")).toBeInTheDocument();
            expect(screen.getByText("Agent Fetches: 1,234")).toBeInTheDocument();
            expect(screen.getByText("Share: 75%")).toBeInTheDocument();
        });

        it("renders nothing when inactive", () => {
            const { container } = render(<AgentFamiliesTooltip active={false} payload={payload} />);

            expect(container).toBeEmptyDOMElement();
        });
    });
});
