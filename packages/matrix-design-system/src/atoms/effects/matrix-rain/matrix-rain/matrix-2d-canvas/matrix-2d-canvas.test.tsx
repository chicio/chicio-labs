import { render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Matrix2DCanvas } from "./matrix-2d-canvas";

describe("Matrix2DCanvas", () => {
    beforeEach(() => {
        vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    describe("onCanvas", () => {
        it("receives the canvas element it renders, then null when it unmounts", () => {
            const onCanvas = vi.fn();

            const { container, unmount } = render(
                <Matrix2DCanvas fontSize={16} density={0.95} paused={false} onCanvas={onCanvas} />,
            );

            expect(onCanvas).toHaveBeenCalledTimes(1);
            expect(onCanvas).toHaveBeenLastCalledWith(container.querySelector("canvas"));

            unmount();

            expect(onCanvas).toHaveBeenCalledTimes(2);
            expect(onCanvas).toHaveBeenLastCalledWith(null);
        });

        it("is not called again when the host re-renders it with a new callback", () => {
            const first = vi.fn();
            const second = vi.fn();

            const { rerender } = render(
                <Matrix2DCanvas fontSize={16} density={0.95} paused={false} onCanvas={first} />,
            );
            rerender(<Matrix2DCanvas fontSize={16} density={0.95} paused={false} onCanvas={second} />);

            expect(first).toHaveBeenCalledTimes(1);
            expect(second).not.toHaveBeenCalled();
        });

        it("renders without a callback", () => {
            const { container } = render(<Matrix2DCanvas fontSize={16} density={0.95} paused={false} />);

            expect(container.querySelector("canvas")).toBeInTheDocument();
        });
    });
});
