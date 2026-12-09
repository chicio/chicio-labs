import { describe, it, expect, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { createElement } from "react";
import { useHasChosenSound, useSoundStore } from "./use-sound-store";
import { writeSound } from "../state/sound/sound";

describe("useSoundStore", () => {
    beforeEach(() => {
        localStorage.clear();
    });

    it("reads off when nothing is stored", () => {
        const { result } = renderHook(() => useSoundStore());

        expect(result.current).toBe("off");
    });

    it("reads the stored level", () => {
        writeSound("effects");
        const { result } = renderHook(() => useSoundStore());

        expect(result.current).toBe("effects");
    });

    it("re-renders when the level is written", () => {
        const { result } = renderHook(() => useSoundStore());

        act(() => {
            writeSound("effects-and-music");
        });

        expect(result.current).toBe("effects-and-music");
    });

    it("stops re-rendering after unmount", () => {
        const { result, unmount } = renderHook(() => useSoundStore());
        unmount();

        act(() => {
            writeSound("effects");
        });

        expect(result.current).toBe("off");
    });

    it("renders off on the server even when a level is stored", () => {
        writeSound("effects-and-music");
        const Probe = () => createElement("span", null, useSoundStore());

        expect(renderToString(createElement(Probe))).toContain("off");
    });
});

describe("useHasChosenSound", () => {
    beforeEach(() => {
        localStorage.clear();
    });

    it("is false until a level is written, then true", () => {
        const { result } = renderHook(() => useHasChosenSound());
        expect(result.current).toBe(false);

        act(() => {
            writeSound("off");
        });

        expect(result.current).toBe(true);
    });

    it("renders false on the server even when a level is stored", () => {
        writeSound("effects");
        const Probe = () => createElement("span", null, String(useHasChosenSound()));

        expect(renderToString(createElement(Probe))).toContain("false");
    });

    it("stops re-rendering after unmount", () => {
        const { result, unmount } = renderHook(() => useHasChosenSound());
        unmount();

        act(() => {
            writeSound("effects");
        });

        expect(result.current).toBe(false);
    });
});
