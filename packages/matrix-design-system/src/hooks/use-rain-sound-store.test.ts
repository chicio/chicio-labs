import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { createElement } from "react";
import { useRainSoundStore } from "./use-rain-sound-store";
import { writeRainSound } from "../state/rain-sound/rain-sound";

describe("useRainSoundStore", () => {
    beforeEach(() => {
        localStorage.clear();
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("reads off when nothing is stored", () => {
        const { result } = renderHook(() => useRainSoundStore());

        expect(result.current).toBe(false);
    });

    it("reads what is stored", () => {
        writeRainSound(true);
        const { result } = renderHook(() => useRainSoundStore());

        expect(result.current).toBe(true);
    });

    it("re-renders when the switch is written", () => {
        const { result } = renderHook(() => useRainSoundStore());

        act(() => {
            writeRainSound(true);
        });

        expect(result.current).toBe(true);
    });

    it("removes its rain-sound-change listener on unmount", () => {
        const removeListener = vi.spyOn(window, "removeEventListener");
        const { unmount } = renderHook(() => useRainSoundStore());

        unmount();

        expect(removeListener).toHaveBeenCalledWith("rain-sound-change", expect.any(Function));
    });

    it("renders off on the server even when it is switched on", () => {
        writeRainSound(true);
        const Probe = () => createElement("span", null, String(useRainSoundStore()));

        expect(renderToString(createElement(Probe))).toContain("false");
    });
});
