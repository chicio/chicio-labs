import { describe, it, expect, beforeEach } from "vitest";
import { FakeAudioContext } from "../test-utils/fake-audio-context";
import { getRainNoise } from "./rain-noise";

describe("getRainNoise", () => {
    let context: FakeAudioContext;

    beforeEach(() => {
        FakeAudioContext.reset();
        context = new FakeAudioContext();
        context.sampleRate = 8000;
    });

    it("makes a 4 second stereo buffer of finite pink noise within -1..1", () => {
        const buffer = getRainNoise(context as unknown as AudioContext, 1);

        expect(buffer.numberOfChannels).toBe(2);
        expect(buffer.length).toBe(32000);
        expect(buffer.sampleRate).toBe(8000);

        [0, 1].forEach((channel) => {
            const data = buffer.getChannelData(channel);

            expect(data.some((sample) => sample !== 0)).toBe(true);
            expect(data.every((sample) => Number.isFinite(sample) && sample >= -1 && sample <= 1)).toBe(true);
        });
    });

    it("gives each channel its own noise", () => {
        const buffer = getRainNoise(context as unknown as AudioContext, 1);

        expect(Array.from(buffer.getChannelData(0).slice(0, 50))).not.toEqual(
            Array.from(buffer.getChannelData(1).slice(0, 50)),
        );
    });

    it("is generated once per context, however often it is asked for", () => {
        const first = getRainNoise(context as unknown as AudioContext, 1);
        const second = getRainNoise(context as unknown as AudioContext, 2);

        expect(second).toBe(first);
        expect(context.buffers).toHaveLength(1);
    });

    it("is made again for another context", () => {
        const other = new FakeAudioContext();

        expect(getRainNoise(other as unknown as AudioContext, 1)).not.toBe(
            getRainNoise(context as unknown as AudioContext, 1),
        );
    });

    it("is the same noise for the same seed", () => {
        const other = new FakeAudioContext();
        other.sampleRate = 8000;

        expect(
            Array.from(
                getRainNoise(other as unknown as AudioContext, 7)
                    .getChannelData(0)
                    .slice(0, 100),
            ),
        ).toEqual(
            Array.from(
                getRainNoise(context as unknown as AudioContext, 7)
                    .getChannelData(0)
                    .slice(0, 100),
            ),
        );
    });
});
