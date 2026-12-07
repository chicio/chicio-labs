// @vitest-environment-options {"url":"https://www.fabrizioduroni.it/"}
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { TrackingOptIn } from "./tracking-optin";

vi.mock("@next/third-parties/google", () => ({
    GoogleAnalytics: () => <div data-testid="google-analytics" />,
}));

describe("TrackingOptIn on a production host", () => {
    describe("when enabled", () => {
        it("renders Google Analytics", () => {
            render(<TrackingOptIn enabled={true} />);
            expect(screen.getByTestId("google-analytics")).toBeInTheDocument();
        });
    });

    describe("when disabled", () => {
        it("renders nothing", () => {
            const { container } = render(<TrackingOptIn enabled={false} />);
            expect(container.firstChild).toBeNull();
        });
    });
});
