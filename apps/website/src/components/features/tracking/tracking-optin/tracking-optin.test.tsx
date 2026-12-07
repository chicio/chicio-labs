import { describe, it, expect, vi } from "vitest";
import { render } from "@testing-library/react";
import { TrackingOptIn } from "./tracking-optin";

vi.mock("@next/third-parties/google", () => ({
    GoogleAnalytics: () => <div data-testid="google-analytics" />,
}));

describe("TrackingOptIn", () => {
    describe("when enabled on a test host", () => {
        it("renders nothing, since Test Traffic never counts", () => {
            const { container } = render(<TrackingOptIn enabled={true} />);
            expect(container.firstChild).toBeNull();
        });
    });

    describe("when disabled", () => {
        it("renders nothing", () => {
            const { container } = render(<TrackingOptIn enabled={false} />);
            expect(container.firstChild).toBeNull();
        });
    });
});
