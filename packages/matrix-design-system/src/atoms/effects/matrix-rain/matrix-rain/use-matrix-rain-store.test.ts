import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { FakeAudioContext } from "../../../../test-utils/fake-audio-context";
import { requestMatrixRainPause } from "../../../../state/matrix-rain-pause/matrix-rain-pause";
import { writeSound } from "../../../../state/sound/sound";
import { useMatrixRainStore } from "./use-matrix-rain-store";

const webGpu = vi.hoisted(() => ({ supported: true as boolean | null }));

vi.mock("../../../../hooks/use-webgpu-supported", () => ({
    useWebGpuSupported: () => webGpu.supported,
}));

describe("useMatrixRainStore", () => {
    beforeEach(() => {
        localStorage.clear();
        webGpu.supported = true;
        vi.stubGlobal(
            "IntersectionObserver",
            class {
                observe = vi.fn();
                disconnect = vi.fn();
            },
        );
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    describe("which renderer shows", () => {
        it.each([
            [true, true, false],
            [false, false, true],
            [null, false, false],
        ])(
            "with WebGPU supported = %s shows WebGPU %s and the 2D fallback %s",
            (supported, showWebGpu, showFallback) => {
                webGpu.supported = supported;
                const { result } = renderHook(() => useMatrixRainStore());

                expect(result.current.state.showWebGpu).toBe(showWebGpu);
                expect(result.current.state.showFallback).toBe(showFallback);
            },
        );

        it("falls back to 2D once the WebGPU renderer has failed", () => {
            const { result } = renderHook(() => useMatrixRainStore());

            act(() => {
                result.current.effects.onWebGpuError();
            });

            expect(result.current.state.showWebGpu).toBe(false);
            expect(result.current.state.showFallback).toBe(true);
        });
    });

    describe("sound", () => {
        beforeEach(() => {
            FakeAudioContext.reset();
            vi.stubGlobal("AudioContext", FakeAudioContext);
            writeSound("on");
            vi.useFakeTimers();
        });

        afterEach(() => {
            vi.useRealTimers();
        });

        it("plays none, whatever the rain does: the Matrix Background Music does not follow it", () => {
            const { unmount } = renderHook(() => useMatrixRainStore());
            vi.advanceTimersByTime(2000);

            let release = () => {};
            act(() => {
                release = requestMatrixRainPause();
            });
            vi.advanceTimersByTime(2000);
            act(() => release());
            vi.advanceTimersByTime(2000);

            unmount();
            vi.advanceTimersByTime(2000);

            expect(FakeAudioContext.instances).toHaveLength(0);
        });
    });
});
