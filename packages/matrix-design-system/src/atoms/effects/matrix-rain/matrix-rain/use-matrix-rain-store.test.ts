import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { isRainFalling, readFallingRain } from "../../../../state/rain-sound/rain-sound-falling";
import { requestMatrixRainPause } from "../../../../state/matrix-rain-pause/matrix-rain-pause";
import { MATRIX_RAIN_DEFAULTS, writeMatrixSettings } from "../../../../state/matrix-rain/matrix-settings";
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

    describe("the Rain Sound it takes part in", () => {
        it("reports rain falling at the settings' step rate and Density when WebGPU draws it", () => {
            writeMatrixSettings({
                ...MATRIX_RAIN_DEFAULTS,
                rain: { density: 0.9, stepRate: 14, fontSize: 20 },
            });
            renderHook(() => useMatrixRainStore());

            expect(isRainFalling()).toBe(true);
            expect(readFallingRain()).toMatchObject({ stepRate: 14, density: 0.9 });
        });

        it("reports the 2D renderer's own fixed 20 Steps per second, whatever the step rate setting", () => {
            webGpu.supported = false;
            writeMatrixSettings({
                ...MATRIX_RAIN_DEFAULTS,
                rain: { density: 0.9, stepRate: 14, fontSize: 20 },
            });
            renderHook(() => useMatrixRainStore());

            expect(readFallingRain()).toMatchObject({ stepRate: 20, density: 0.9 });
        });

        it("counts the Columns from the Glyph size over the viewport", () => {
            vi.stubGlobal("innerWidth", 1000);
            writeMatrixSettings({
                ...MATRIX_RAIN_DEFAULTS,
                rain: { density: 0.9, stepRate: 14, fontSize: 25 },
            });
            renderHook(() => useMatrixRainStore());

            expect(readFallingRain()?.columns).toBe(40);
        });

        it("reports nothing before any renderer shows", () => {
            webGpu.supported = null;
            renderHook(() => useMatrixRainStore());

            expect(isRainFalling()).toBe(false);
        });

        it("reports nothing while the rain is paused, and again once it is not", () => {
            let release = () => {};
            act(() => {
                release = requestMatrixRainPause();
            });
            const { unmount } = renderHook(() => useMatrixRainStore());
            expect(isRainFalling()).toBe(false);

            act(() => release());
            expect(isRainFalling()).toBe(true);

            unmount();
            expect(isRainFalling()).toBe(false);
        });
    });
});
