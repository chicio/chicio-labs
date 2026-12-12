import { afterEach, describe, expect, it, vi } from "vitest";
import { getOsReducedMotion, subscribeOsReducedMotion } from "./os-reduced-motion";

const stubWindow = (matches: boolean) => {
    const list = { matches, addEventListener: vi.fn(), removeEventListener: vi.fn() };
    const matchMedia = vi.fn(() => list);

    vi.stubGlobal("window", { matchMedia });

    return { list, matchMedia };
};

describe("os-reduced-motion", () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    describe("getOsReducedMotion", () => {
        it.each([true, false])("reports what the prefers-reduced-motion media query says (%s)", (matches) => {
            const { matchMedia } = stubWindow(matches);

            expect(getOsReducedMotion()).toBe(matches);
            expect(matchMedia).toHaveBeenCalledWith("(prefers-reduced-motion: reduce)");
        });

        it("is false without a window", () => {
            expect(getOsReducedMotion()).toBe(false);
        });

        it("is false when the window cannot match media", () => {
            vi.stubGlobal("window", {});

            expect(getOsReducedMotion()).toBe(false);
        });
    });

    describe("subscribeOsReducedMotion", () => {
        it("listens for changes of the query and stops on unsubscribe", () => {
            const { list } = stubWindow(false);
            const callback = vi.fn();

            const unsubscribe = subscribeOsReducedMotion(callback);

            expect(list.addEventListener).toHaveBeenCalledWith("change", callback);
            expect(list.removeEventListener).not.toHaveBeenCalled();

            unsubscribe();

            expect(list.removeEventListener).toHaveBeenCalledWith("change", callback);
        });

        it("does nothing without a window", () => {
            expect(() => subscribeOsReducedMotion(vi.fn())()).not.toThrow();
        });

        it("does nothing when the window cannot match media", () => {
            vi.stubGlobal("window", {});

            expect(() => subscribeOsReducedMotion(vi.fn())()).not.toThrow();
        });
    });
});
