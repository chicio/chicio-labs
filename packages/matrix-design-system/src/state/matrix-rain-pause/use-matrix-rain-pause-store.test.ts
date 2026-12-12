import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, it, expect } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { requestMatrixRainPause } from "./matrix-rain-pause";
import { useMatrixRainPauseStore } from "./use-matrix-rain-pause-store";

describe("useMatrixRainPauseStore", () => {
    it("follows the requests made and released while it is mounted", () => {
        const { result } = renderHook(() => useMatrixRainPauseStore());
        expect(result.current).toBe(false);

        let release = () => {};
        act(() => {
            release = requestMatrixRainPause();
        });
        expect(result.current).toBe(true);

        act(() => release());
        expect(result.current).toBe(false);
    });

    it("reads a request made before it mounted", () => {
        const release = requestMatrixRainPause();
        const { result } = renderHook(() => useMatrixRainPauseStore());

        expect(result.current).toBe(true);

        act(() => release());
    });

    it("renders as not paused on the server, whatever was requested, so the page hydrates the same", () => {
        const release = requestMatrixRainPause();
        const Probe = () => createElement("span", null, String(useMatrixRainPauseStore()));

        expect(renderToString(createElement(Probe))).toContain("false");

        release();
    });
});
