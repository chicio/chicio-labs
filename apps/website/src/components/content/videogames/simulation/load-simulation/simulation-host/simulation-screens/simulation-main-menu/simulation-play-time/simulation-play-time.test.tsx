import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SimulationPlayTime } from "./simulation-play-time";

describe("SimulationPlayTime", () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    it("shows the time elapsed since the collection started and ticks every second", () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date(1992, 0, 1, 0, 1, 5));
        render(<SimulationPlayTime />);

        expect(screen.getByLabelText("Time")).toHaveTextContent("000000:01:05");

        act(() => {
            vi.advanceTimersByTime(1000);
        });

        expect(screen.getByLabelText("Time")).toHaveTextContent("000000:01:06");
    });

    it("stops ticking when it goes away", () => {
        vi.useFakeTimers();
        const { unmount } = render(<SimulationPlayTime />);

        unmount();

        expect(vi.getTimerCount()).toBe(0);
    });
});
