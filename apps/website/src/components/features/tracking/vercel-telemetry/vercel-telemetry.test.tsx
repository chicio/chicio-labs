import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { VercelTelemetry } from "./vercel-telemetry";

vi.mock("@vercel/analytics/next", () => ({
    Analytics: () => <div data-testid="vercel-analytics" />,
}));

vi.mock("@vercel/speed-insights/next", () => ({
    SpeedInsights: () => <div data-testid="speed-insights" />,
}));

describe("VercelTelemetry", () => {
    it("renders Web Analytics and Speed Insights without any consent prop", () => {
        render(<VercelTelemetry />);
        expect(screen.getByTestId("vercel-analytics")).toBeInTheDocument();
        expect(screen.getByTestId("speed-insights")).toBeInTheDocument();
    });
});
