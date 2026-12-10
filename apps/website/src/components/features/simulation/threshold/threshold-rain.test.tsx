import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSwirlRenderer } from "@/lib/threshold/swirl-renderer";
import { Threshold } from "./threshold";

const rainProps = vi.hoisted(() => ({ current: null as null | Record<string, unknown> }));

vi.mock("matrix-design-system", async (importOriginal) => ({
    ...(await importOriginal<typeof import("matrix-design-system")>()),
    Matrix2DCanvas: (props: Record<string, unknown>) => {
        rainProps.current = props;

        return null;
    },
}));
vi.mock("@/lib/threshold/swirl-renderer", () => ({ createSwirlRenderer: vi.fn() }));
vi.mock("@/lib/threshold/play-swirl-sound", () => ({ playSwirlSound: vi.fn(() => vi.fn()) }));

const createRenderer = vi.mocked(createSwirlRenderer);

const renderThreshold = (direction: "in" | "out" = "in") =>
    render(
        <Threshold
            direction={direction}
            name="Final Fantasy VII"
            askSound={false}
            soundOn={false}
            swirlSoundUrl="/swirl.mp3"
            onSoundAnswer={vi.fn()}
            onComplete={vi.fn()}
            onAbort={vi.fn()}
        />,
    );

describe("Threshold rain", () => {
    beforeEach(() => {
        localStorage.clear();
        vi.useFakeTimers();
        createRenderer.mockReturnValue({ render: vi.fn(), dispose: vi.fn() });
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.clearAllMocks();
    });

    it("lets the rain fall, at the density and size the swirl is tuned for", () => {
        renderThreshold();

        expect(rainProps.current).toMatchObject({ fontSize: 16, density: 0.95, paused: false });
    });

    it("waits for the rain canvas before starting the swirl", () => {
        renderThreshold();

        act(() => {
            vi.advanceTimersByTime(100);
        });

        expect(createRenderer).not.toHaveBeenCalled();
    });

    it("starts the swirl once the rain hands over its canvas", () => {
        renderThreshold();

        act(() => {
            (rainProps.current!.onCanvas as (canvas: HTMLCanvasElement) => void)(document.createElement("canvas"));
        });
        act(() => {
            vi.advanceTimersByTime(100);
        });

        expect(createRenderer).toHaveBeenCalledTimes(1);
    });

    it("draws the swirl on its own canvas and samples the rain from the canvas the rain handed over", () => {
        const { container } = renderThreshold();
        const rainCanvas = document.createElement("canvas");

        act(() => {
            (rainProps.current!.onCanvas as (canvas: HTMLCanvasElement) => void)(rainCanvas);
        });
        act(() => {
            vi.advanceTimersByTime(100);
        });

        const [drawOn, sampleFrom] = createRenderer.mock.calls[0];

        expect(sampleFrom).toBe(rainCanvas);
        expect(drawOn).toBe(container.querySelector("canvas"));
        expect(drawOn).not.toBe(rainCanvas);
    });

    describe("the rain freezes under the swirl", () => {
        const handOverCanvas = () => {
            act(() => {
                (rainProps.current!.onCanvas as (canvas: HTMLCanvasElement) => void)(document.createElement("canvas"));
            });
        };

        const advance = (ms: number) => {
            act(() => {
                vi.advanceTimersByTime(ms);
            });
        };

        it("falls through the rain phase, stops for the swirl and the flash, going in", () => {
            renderThreshold();
            handOverCanvas();
            advance(16);

            expect(rainProps.current).toMatchObject({ paused: false });

            advance(300);

            expect(rainProps.current).toMatchObject({ paused: false });

            advance(200);

            expect(rainProps.current).toMatchObject({ paused: true });

            advance(1000);

            expect(rainProps.current).toMatchObject({ paused: true });
        });

        it("is stopped for the flash and the swirl and falls again for the last 400 ms, going out", () => {
            renderThreshold("out");

            expect(rainProps.current).toMatchObject({ paused: true });

            handOverCanvas();
            advance(16 + 900);

            expect(rainProps.current).toMatchObject({ paused: true });

            advance(200);

            expect(rainProps.current).toMatchObject({ paused: false });
        });
    });
});
