import { describe, it, expect, vi } from "vitest";
import { render } from "@testing-library/react";
import { MatrixBackgroundMusic } from "./matrix-background-music";

const mocks = vi.hoisted(() => ({ useMatrixBackgroundMusic: vi.fn() }));

vi.mock("matrix-design-system", () => ({
    useMatrixBackgroundMusic: mocks.useMatrixBackgroundMusic,
}));

describe("MatrixBackgroundMusic binding", () => {
    it("draws nothing", () => {
        const { container } = render(<MatrixBackgroundMusic />);

        expect(container).toBeEmptyDOMElement();
    });

    it("gives the design system the two files the site serves", () => {
        mocks.useMatrixBackgroundMusic.mockClear();

        render(<MatrixBackgroundMusic />);

        expect(mocks.useMatrixBackgroundMusic).toHaveBeenCalledWith({
            room: "/media/audio/rain-sound-room.mp3",
            boom: "/media/audio/rain-sound-boom.mp3",
        });
    });
});
