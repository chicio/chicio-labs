import { describe, it, expect, vi, beforeEach } from "vitest";
import { act } from "@testing-library/react";
import { render } from "@/test-utils";
import { writeConsent } from "@/lib/consents/consents";

const { mockSendPageView, navigation } = vi.hoisted(() => ({
    mockSendPageView: vi.fn(),
    navigation: { pathname: "/blog" },
}));

vi.mock("next/navigation", () => ({ usePathname: () => navigation.pathname }));
vi.mock("@/lib/tracking/send-page-view", () => ({ sendPageView: mockSendPageView }));

import { AnonymousPageViews } from "./anonymous-page-views";

const consentKey = "fabrizioduroni_cookieConsent";

const setVisibility = (state: "hidden" | "visible") => {
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state });
    document.dispatchEvent(new Event("visibilitychange"));
};

describe("AnonymousPageViews", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        localStorage.clear();
        navigation.pathname = "/blog";
        setVisibility("visible");
    });

    it("renders nothing", () => {
        const { container } = render(<AnonymousPageViews />);

        expect(container).toBeEmptyDOMElement();
    });

    describe("a visitor who accepted cookies", () => {
        beforeEach(() => {
            localStorage.setItem(consentKey, "accepted");
        });

        it("sends nothing on load, since Google Analytics counts the page", () => {
            render(<AnonymousPageViews />);

            expect(mockSendPageView).not.toHaveBeenCalled();
        });

        it("sends nothing when the page is hidden or left", () => {
            render(<AnonymousPageViews />);

            setVisibility("hidden");
            window.dispatchEvent(new Event("pagehide"));

            expect(mockSendPageView).not.toHaveBeenCalled();
        });
    });

    describe("a visitor who rejected cookies", () => {
        beforeEach(() => {
            localStorage.setItem(consentKey, "rejected");
        });

        it("sends the page once, on load", () => {
            render(<AnonymousPageViews />);

            expect(mockSendPageView).toHaveBeenCalledOnce();
            expect(mockSendPageView).toHaveBeenCalledWith("/blog");
        });

        it("does not send it again when the page is hidden or left", () => {
            render(<AnonymousPageViews />);

            setVisibility("hidden");
            window.dispatchEvent(new Event("pagehide"));

            expect(mockSendPageView).toHaveBeenCalledOnce();
        });

        it("sends the next page on a soft navigation", () => {
            const { rerender } = render(<AnonymousPageViews />);

            navigation.pathname = "/about-me";
            rerender(<AnonymousPageViews />);

            expect(mockSendPageView.mock.calls).toEqual([["/blog"], ["/about-me"]]);
        });
    });

    describe("a visitor who has not decided yet", () => {
        it("sends nothing while the banner is showing", () => {
            render(<AnonymousPageViews />);

            expect(mockSendPageView).not.toHaveBeenCalled();
        });

        it("sends the page the moment they reject", () => {
            render(<AnonymousPageViews />);

            act(() => writeConsent("rejected"));

            expect(mockSendPageView).toHaveBeenCalledOnce();
            expect(mockSendPageView).toHaveBeenCalledWith("/blog");
        });

        it("sends nothing when they accept, not even when they leave afterwards", () => {
            render(<AnonymousPageViews />);

            act(() => writeConsent("accepted"));
            setVisibility("hidden");
            window.dispatchEvent(new Event("pagehide"));

            expect(mockSendPageView).not.toHaveBeenCalled();
        });

        it("sends the page when the tab becomes hidden", () => {
            render(<AnonymousPageViews />);

            setVisibility("hidden");

            expect(mockSendPageView).toHaveBeenCalledOnce();
            expect(mockSendPageView).toHaveBeenCalledWith("/blog");
        });

        it("does not send when the tab becomes visible again", () => {
            render(<AnonymousPageViews />);

            setVisibility("visible");

            expect(mockSendPageView).not.toHaveBeenCalled();
        });

        it("sends the page on pagehide", () => {
            render(<AnonymousPageViews />);

            window.dispatchEvent(new Event("pagehide"));

            expect(mockSendPageView).toHaveBeenCalledOnce();
            expect(mockSendPageView).toHaveBeenCalledWith("/blog");
        });

        it("sends the page once when the tab is hidden and the page then hides", () => {
            render(<AnonymousPageViews />);

            setVisibility("hidden");
            window.dispatchEvent(new Event("pagehide"));

            expect(mockSendPageView).toHaveBeenCalledOnce();
        });

        it("sends the page they leave on a soft navigation, and the next one when it is left", () => {
            const { rerender } = render(<AnonymousPageViews />);

            navigation.pathname = "/about-me";
            rerender(<AnonymousPageViews />);

            expect(mockSendPageView.mock.calls).toEqual([["/blog"]]);

            window.dispatchEvent(new Event("pagehide"));

            expect(mockSendPageView.mock.calls).toEqual([["/blog"], ["/about-me"]]);
        });

        it("stops listening once unmounted", () => {
            const { unmount } = render(<AnonymousPageViews />);

            unmount();
            window.dispatchEvent(new Event("pagehide"));

            expect(mockSendPageView).not.toHaveBeenCalled();
        });
    });
});
