import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import type { TooltipContentProps } from "recharts";
import { PeopleVsAgentsTooltip } from "./index";

const payloadFor = (people: number, agents: number | null) =>
    [{ payload: { bucket: "202611", people, agents } }] as unknown as TooltipContentProps["payload"];

describe("PeopleVsAgentsTooltip", () => {
    describe("render", () => {
        it("shows people, AI agents and the AI agents share", () => {
            render(<PeopleVsAgentsTooltip active payload={payloadFor(300, 100)} granularity="month" />);

            expect(screen.getByText("Nov '26")).toBeInTheDocument();
            expect(screen.getByText("People: 300")).toBeInTheDocument();
            expect(screen.getByText("AI agents: 100")).toBeInTheDocument();
            expect(screen.getByText("AI agents share: 25%")).toBeInTheDocument();
        });

        it("labels a week bucket as a week", () => {
            const payload = [
                { payload: { bucket: "202649", people: 1, agents: 1 } },
            ] as unknown as TooltipContentProps["payload"];

            render(<PeopleVsAgentsTooltip active payload={payload} granularity="week" />);

            expect(screen.getByText("W49 '26")).toBeInTheDocument();
        });

        it("shows people only when AI agents were not counted yet", () => {
            render(<PeopleVsAgentsTooltip active payload={payloadFor(300, null)} granularity="month" />);

            expect(screen.getByText("People: 300")).toBeInTheDocument();
            expect(screen.queryByText(/AI agents/)).not.toBeInTheDocument();
        });

        it("shows a 0% share for an empty month", () => {
            render(<PeopleVsAgentsTooltip active payload={payloadFor(0, 0)} granularity="month" />);

            expect(screen.getByText("AI agents share: 0%")).toBeInTheDocument();
        });

        it("renders nothing when inactive", () => {
            const { container } = render(
                <PeopleVsAgentsTooltip active={false} payload={payloadFor(1, 1)} granularity="month" />,
            );

            expect(container).toBeEmptyDOMElement();
        });
    });
});
