import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { createElement } from "react";
import { useHasChosenSound, useSoundStore } from "./use-sound-store";
import { writeSound } from "../state/sound/sound";

describe("useSoundStore", () => {
    beforeEach(() => {
        localStorage.clear();
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("reads on when nothing is stored", () => {
        const { result } = renderHook(() => useSoundStore());

        expect(result.current).toBe("on");
    });

    it("reads the stored preference", () => {
        writeSound("off");
        const { result } = renderHook(() => useSoundStore());

        expect(result.current).toBe("off");
    });

    it("re-renders when the preference is written", () => {
        const { result } = renderHook(() => useSoundStore());

        act(() => {
            writeSound("off");
        });

        expect(result.current).toBe("off");

        act(() => {
            writeSound("on");
        });

        expect(result.current).toBe("on");
    });

    it("removes its sound-change listener on unmount", () => {
        const removeListener = vi.spyOn(window, "removeEventListener");
        const { unmount } = renderHook(() => useSoundStore());

        unmount();

        expect(removeListener).toHaveBeenCalledWith("sound-change", expect.any(Function));
    });

    it("renders off on the server even when on is stored", () => {
        writeSound("on");
        const Probe = () => createElement("span", null, useSoundStore());

        expect(renderToString(createElement(Probe))).toContain("off");
    });
});

describe("useHasChosenSound", () => {
    beforeEach(() => {
        localStorage.clear();
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it("is false until a preference is written, then true", () => {
        const { result } = renderHook(() => useHasChosenSound());
        expect(result.current).toBe(false);

        act(() => {
            writeSound("off");
        });

        expect(result.current).toBe(true);
    });

    it("renders false on the server even when a preference is stored", () => {
        writeSound("on");
        const Probe = () => createElement("span", null, String(useHasChosenSound()));

        expect(renderToString(createElement(Probe))).toContain("false");
    });

    it("removes its sound-change listener on unmount", () => {
        const removeListener = vi.spyOn(window, "removeEventListener");
        const { unmount } = renderHook(() => useHasChosenSound());

        unmount();

        expect(removeListener).toHaveBeenCalledWith("sound-change", expect.any(Function));
    });
});
