import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { requestMatrixRainPause } from "../../../../state/matrix-rain-pause/matrix-rain-pause";
import { useMatrixRainActivity } from "./use-matrix-rain-activity";

const reducedMotion = vi.hoisted(() => ({ current: false }));

vi.mock("../../../../hooks/use-reduced-motions", () => ({
    useReducedMotions: () => reducedMotion.current,
}));

type Callback = (entries: Array<Partial<IntersectionObserverEntry>>) => void;

describe("useMatrixRainActivity", () => {
    let callback: Callback;
    let disconnect: ReturnType<typeof vi.fn>;

    beforeEach(() => {
        reducedMotion.current = false;
        disconnect = vi.fn();
        vi.stubGlobal(
            "IntersectionObserver",
            class {
                constructor(observerCallback: Callback) {
                    callback = observerCallback;
                }
                observe = vi.fn();
                disconnect = disconnect;
            },
        );
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("is running while the element is on screen and nothing asks it to pause", () => {
        const { result } = renderHook(() => useMatrixRainActivity(document.createElement("div")));

        expect(result.current).toBe(false);
    });

    it("is paused when the element leaves the screen", () => {
        const { result } = renderHook(() => useMatrixRainActivity(document.createElement("div")));

        act(() => callback([{ isIntersecting: false, intersectionRect: { height: 0 } as DOMRectReadOnly }]));

        expect(result.current).toBe(true);
    });

    it("is paused under reduced motion", () => {
        reducedMotion.current = true;

        const { result } = renderHook(() => useMatrixRainActivity(document.createElement("div")));

        expect(result.current).toBe(true);
    });

    it("is paused while a pause is requested, and runs again once it is released", () => {
        const { result } = renderHook(() => useMatrixRainActivity(document.createElement("div")));
        let release = () => {};

        act(() => {
            release = requestMatrixRainPause();
        });
        expect(result.current).toBe(true);

        act(() => release());
        expect(result.current).toBe(false);
    });

    it("is paused by a request even before it has an element to observe", () => {
        const release = requestMatrixRainPause();
        const { result } = renderHook(() => useMatrixRainActivity(null));

        expect(result.current).toBe(true);

        act(() => release());
        expect(result.current).toBe(false);
    });

    it("stops observing when it goes away", () => {
        const { unmount } = renderHook(() => useMatrixRainActivity(document.createElement("div")));

        unmount();

        expect(disconnect).toHaveBeenCalledOnce();
    });
});
