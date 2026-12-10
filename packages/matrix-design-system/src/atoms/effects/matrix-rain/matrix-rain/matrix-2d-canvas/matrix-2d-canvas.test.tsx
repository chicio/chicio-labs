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

        it("tells the latest callback, not the first, when it unmounts", () => {
            const first = vi.fn();
            const second = vi.fn();

            const { rerender, unmount } = render(
                <Matrix2DCanvas fontSize={16} density={0.95} paused={false} onCanvas={first} />,
            );
            rerender(<Matrix2DCanvas fontSize={16} density={0.95} paused={false} onCanvas={second} />);
            unmount();

            expect(first).toHaveBeenCalledTimes(1);
            expect(second).toHaveBeenCalledTimes(1);
            expect(second).toHaveBeenCalledWith(null);
        });

        it("still draws the rain on the canvas it hands over", () => {
            const context = { scale: vi.fn(), fillRect: vi.fn(), fillText: vi.fn() };
            vi.mocked(HTMLCanvasElement.prototype.getContext).mockReturnValue(
                context as unknown as CanvasRenderingContext2D,
            );
            vi.spyOn(HTMLCanvasElement.prototype, "getBoundingClientRect").mockReturnValue({
                width: 160,
                height: 160,
            } as DOMRect);

            render(<Matrix2DCanvas fontSize={16} density={0.95} paused onCanvas={vi.fn()} />);

            expect(context.fillRect).toHaveBeenCalled();
            expect(context.fillText).toHaveBeenCalled();
        });

        it("renders without a callback", () => {
            const { container } = render(<Matrix2DCanvas fontSize={16} density={0.95} paused={false} />);

            expect(container.querySelector("canvas")).toBeInTheDocument();
        });
    });
});
