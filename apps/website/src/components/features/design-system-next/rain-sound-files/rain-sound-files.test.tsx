import { describe, it, expect, vi } from "vitest";
import { render } from "@testing-library/react";
import { RainSoundFiles } from "./rain-sound-files";

const mocks = vi.hoisted(() => ({ release: vi.fn(), configure: vi.fn() }));

vi.mock("matrix-design-system", () => ({
    configureRainSoundFiles: mocks.configure.mockReturnValue(mocks.release),
}));

describe("RainSoundFiles binding", () => {
    it("draws nothing", () => {
        const { container } = render(<RainSoundFiles />);

        expect(container).toBeEmptyDOMElement();
    });

    it("gives the design system the two files the site serves, once", () => {
        mocks.configure.mockClear();

        render(<RainSoundFiles />);

        expect(mocks.configure).toHaveBeenCalledTimes(1);
        expect(mocks.configure).toHaveBeenCalledWith({
            room: "/media/audio/rain-sound-room.mp3",
            boom: "/media/audio/rain-sound-boom.mp3",
        });
    });

    it("takes the URLs back when it unmounts", () => {
        mocks.release.mockClear();
        const { unmount } = render(<RainSoundFiles />);

        unmount();

        expect(mocks.release).toHaveBeenCalledTimes(1);
    });
});
