import { describe, it, expect, vi } from "vitest";
import { createPageViewTracker } from "./page-view-tracker";

const setup = () => {
    const send = vi.fn();

    return { send, tracker: createPageViewTracker(send) };
};

describe("createPageViewTracker", () => {
    describe("accepted at load", () => {
        it("sends nothing, because Google Analytics counts the page", () => {
            const { send, tracker } = setup();

            tracker.choose("accepted");
            tracker.navigate("/blog");
            tracker.leave();

            expect(send).not.toHaveBeenCalled();
        });

        it("sends nothing for a soft navigation either", () => {
            const { send, tracker } = setup();

            tracker.choose("accepted");
            tracker.navigate("/blog");
            tracker.navigate("/about-me");

            expect(send).not.toHaveBeenCalled();
        });
    });

    describe("rejected at load", () => {
        it("sends the page at once", () => {
            const { send, tracker } = setup();

            tracker.choose("rejected");
            tracker.navigate("/blog");

            expect(send).toHaveBeenCalledOnce();
            expect(send).toHaveBeenCalledWith("/blog");
        });

        it("sends each page of a soft navigation once", () => {
            const { send, tracker } = setup();

            tracker.choose("rejected");
            tracker.navigate("/blog");
            tracker.navigate("/about-me");

            expect(send.mock.calls).toEqual([["/blog"], ["/about-me"]]);
        });

        it("does not send the same page again when leaving it", () => {
            const { send, tracker } = setup();

            tracker.choose("rejected");
            tracker.navigate("/blog");
            tracker.leave();

            expect(send).toHaveBeenCalledOnce();
        });

        it("does not start a new page view when the pathname has not changed", () => {
            const { send, tracker } = setup();

            tracker.choose("rejected");
            tracker.navigate("/blog");
            tracker.navigate("/blog");

            expect(send).toHaveBeenCalledOnce();
        });
    });

    describe("undecided", () => {
        it("waits while the banner is showing", () => {
            const { send, tracker } = setup();

            tracker.choose("undecided");
            tracker.navigate("/blog");

            expect(send).not.toHaveBeenCalled();
        });

        it("sends the current page when the visitor rejects", () => {
            const { send, tracker } = setup();
            tracker.choose("undecided");
            tracker.navigate("/blog");

            tracker.choose("rejected");

            expect(send).toHaveBeenCalledOnce();
            expect(send).toHaveBeenCalledWith("/blog");
        });

        it("sends the following pages at once after a rejection", () => {
            const { send, tracker } = setup();
            tracker.choose("undecided");
            tracker.navigate("/blog");
            tracker.choose("rejected");

            tracker.navigate("/about-me");

            expect(send.mock.calls).toEqual([["/blog"], ["/about-me"]]);
        });

        it("sends nothing when the visitor accepts, not even on leaving", () => {
            const { send, tracker } = setup();
            tracker.choose("undecided");
            tracker.navigate("/blog");

            tracker.choose("accepted");
            tracker.leave();

            expect(send).not.toHaveBeenCalled();
        });

        it("sends the page when the visitor leaves while still undecided", () => {
            const { send, tracker } = setup();
            tracker.choose("undecided");
            tracker.navigate("/blog");

            tracker.leave();

            expect(send).toHaveBeenCalledOnce();
            expect(send).toHaveBeenCalledWith("/blog");
        });

        it("sends the page it leaves when a soft navigation starts the next one", () => {
            const { send, tracker } = setup();
            tracker.choose("undecided");
            tracker.navigate("/blog");

            tracker.navigate("/about-me");

            expect(send.mock.calls).toEqual([["/blog"]]);
        });

        it("sends each page it leaves once across several soft navigations", () => {
            const { send, tracker } = setup();
            tracker.choose("undecided");
            tracker.navigate("/blog");
            tracker.navigate("/about-me");
            tracker.navigate("/contact");
            tracker.leave();

            expect(send.mock.calls).toEqual([["/blog"], ["/about-me"], ["/contact"]]);
        });

        it("sends a page once when the tab is hidden and the visitor then leaves", () => {
            const { send, tracker } = setup();
            tracker.choose("undecided");
            tracker.navigate("/blog");

            tracker.leave();
            tracker.leave();
            tracker.navigate("/about-me");

            expect(send.mock.calls).toEqual([["/blog"]]);
        });

        it("does not send again when the visitor rejects after the page was already sent", () => {
            const { send, tracker } = setup();
            tracker.choose("undecided");
            tracker.navigate("/blog");
            tracker.leave();

            tracker.choose("rejected");

            expect(send).toHaveBeenCalledOnce();
        });

        it("sends a revisited page again, since it is a new page view", () => {
            const { send, tracker } = setup();
            tracker.choose("undecided");
            tracker.navigate("/blog");
            tracker.navigate("/about-me");
            tracker.navigate("/blog");
            tracker.leave();

            expect(send.mock.calls).toEqual([["/blog"], ["/about-me"], ["/blog"]]);
        });
    });

    describe("before any page view", () => {
        it("sends nothing when leaving or choosing", () => {
            const { send, tracker } = setup();

            tracker.leave();
            tracker.choose("rejected");

            expect(send).not.toHaveBeenCalled();
        });
    });
});
