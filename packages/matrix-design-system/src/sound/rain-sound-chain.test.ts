import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { FakeAudioContext } from "../test-utils/fake-audio-context";
import type { FakeBiquadFilter, FakeBufferSource, FakeGain, FakePanner } from "../test-utils/fake-audio-context";
import type { AudioEngine } from "./audio-engine";
import type { RainDrop } from "./rain-drops";
import { createRainSoundChain } from "./rain-sound-chain";

const drop: RainDrop = { time: 5, offset: 1.25, frequency: 3000, q: 3, peak: 0.4, decay: 0.03, pan: -0.5 };

describe("createRainSoundChain", () => {
    let context: FakeAudioContext;
    let master: FakeGain;
    let noise: AudioBuffer;

    const build = (intensity: number) => {
        const chain = createRainSoundChain({ context, output: master } as unknown as AudioEngine, noise, intensity);
        const [out, drops, hissLevel, rumbleLevel, wobbleDepth] = context.gains.slice(1);
        const [hissHigh, hissLow, rumbleLow] = context.filters;
        const [hiss, rumble] = context.sources;
        const [wobble] = context.oscillators;

        return {
            chain,
            out,
            drops,
            hissLevel,
            rumbleLevel,
            wobbleDepth,
            hissHigh,
            hissLow,
            rumbleLow,
            hiss,
            rumble,
            wobble,
        };
    };

    beforeEach(() => {
        vi.useFakeTimers();
        FakeAudioContext.reset();
        context = new FakeAudioContext();
        context.currentTime = 2;
        master = context.createGain();
        noise = context.createBuffer(2, 100, 8000) as unknown as AudioBuffer;
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    describe("the bed", () => {
        it("fades in over 1.5 seconds into the master gain", () => {
            const { out } = build(0.5);

            expect(out.gain.setValueAtTime).toHaveBeenCalledWith(0.0001, 2);
            expect(out.gain.linearRampToValueAtTime).toHaveBeenCalledWith(1, 3.5);
            expect(out.connected).toEqual([master]);
        });

        it("is a looping hiss: highpass 500 Hz, lowpass 2500 + 5000 times the intensity, gain 0.12 + 0.33 times it", () => {
            const { hiss, hissHigh, hissLow, hissLevel, out } = build(0.5);

            expect(hiss.buffer).toBe(noise);
            expect(hiss.loop).toBe(true);
            expect(hiss.start).toHaveBeenCalledWith(2);
            expect(hissHigh.type).toBe("highpass");
            expect(hissHigh.frequency.value).toBe(500);
            expect(hissLow.type).toBe("lowpass");
            expect(hissLow.frequency.value).toBe(5000);
            expect(hissLevel.gain.value).toBeCloseTo(0.285, 10);
            expect(hiss.connected).toEqual([hissHigh]);
            expect(hissHigh.connected).toEqual([hissLow]);
            expect(hissLow.connected).toEqual([hissLevel]);
            expect(hissLevel.connected).toEqual([out]);
        });

        it("is a looping rumble of the noise's 1 to 3.7 s: lowpass 350 Hz, gain 0.15 + 0.35 times the intensity", () => {
            const { rumble, rumbleLow, rumbleLevel, out } = build(0.5);

            expect(rumble.buffer).toBe(noise);
            expect(rumble.loop).toBe(true);
            expect(rumble.loopStart).toBe(1);
            expect(rumble.loopEnd).toBe(3.7);
            expect(rumble.start).toHaveBeenCalledWith(2, 1);
            expect(rumbleLow.type).toBe("lowpass");
            expect(rumbleLow.frequency.value).toBe(350);
            expect(rumbleLevel.gain.value).toBeCloseTo(0.325, 10);
            expect(rumble.connected).toEqual([rumbleLow]);
            expect(rumbleLow.connected).toEqual([rumbleLevel]);
            expect(rumbleLevel.connected).toEqual([out]);
        });

        it("wobbles the hiss's gain at 0.13 Hz with a depth of 0.04", () => {
            const { wobble, wobbleDepth, hissLevel } = build(0.5);

            expect(wobble.frequency.value).toBe(0.13);
            expect(wobble.start).toHaveBeenCalledWith(2);
            expect(wobbleDepth.gain.value).toBe(0.04);
            expect(wobble.connected).toEqual([wobbleDepth]);
            expect(wobbleDepth.connected).toEqual([hissLevel.gain]);
        });

        it("is louder and brighter the harder it rains", () => {
            const shower = build(0.2);
            const showerHiss = shower.hissLevel.gain.value;
            const showerRumble = shower.rumbleLevel.gain.value;
            const showerBrightness = shower.hissLow.frequency.value;
            context = new FakeAudioContext();
            master = context.createGain();
            const downpour = build(1);

            expect(downpour.hissLevel.gain.value).toBeGreaterThan(showerHiss);
            expect(downpour.rumbleLevel.gain.value).toBeGreaterThan(showerRumble);
            expect(downpour.hissLow.frequency.value).toBeGreaterThan(showerBrightness);
        });
    });

    describe("a drop", () => {
        it("is a burst of the noise from its offset, through its band, with a quick attack and an exponential decay", () => {
            const { chain, drops } = build(0.5);

            chain.play(drop);

            const source = context.sources[2] as FakeBufferSource;
            const band = context.filters[3] as FakeBiquadFilter;
            const gain = context.gains[6] as FakeGain;
            const panner = context.panners[0] as FakePanner;
            expect(source.buffer).toBe(noise);
            expect(source.start).toHaveBeenCalledWith(5, 1.25, expect.closeTo(0.05, 10));
            expect(band.type).toBe("bandpass");
            expect(band.frequency.value).toBe(3000);
            expect(band.Q.value).toBe(3);
            expect(gain.gain.setValueAtTime).toHaveBeenCalledWith(0.0001, 5);
            expect(gain.gain.linearRampToValueAtTime).toHaveBeenCalledWith(0.4, expect.closeTo(5.001, 10));
            expect(gain.gain.exponentialRampToValueAtTime).toHaveBeenCalledWith(0.0001, expect.closeTo(5.03, 10));
            expect(panner.pan.value).toBe(-0.5);
            expect(source.connected).toEqual([band]);
            expect(band.connected).toEqual([gain]);
            expect(gain.connected).toEqual([panner]);
            expect(panner.connected).toEqual([drops]);
        });

        it("lets go of its panner when it ends", () => {
            const { chain } = build(0.5);
            chain.play(drop);

            (context.sources[2] as FakeBufferSource).onended?.();

            expect(context.panners[0].disconnect).toHaveBeenCalled();
        });
    });

    describe("setIntensity", () => {
        it("glides the hiss's brightness and gain and the rumble's gain to the new intensity, without a restart", () => {
            const { chain, hissLow, hissLevel, rumbleLevel, hiss, rumble } = build(0.2);
            context.currentTime = 10;

            chain.setIntensity(1);

            expect(hissLow.frequency.setTargetAtTime).toHaveBeenCalledWith(7500, 10, expect.any(Number));
            expect(hissLevel.gain.setTargetAtTime).toHaveBeenCalledWith(0.45, 10, expect.any(Number));
            expect(rumbleLevel.gain.setTargetAtTime).toHaveBeenCalledWith(0.5, 10, expect.any(Number));
            expect(hissLow.frequency.setTargetAtTime.mock.calls[0][2]).toBeGreaterThan(0);
            expect(hiss.start).toHaveBeenCalledTimes(1);
            expect(rumble.start).toHaveBeenCalledTimes(1);
            expect(context.sources).toHaveLength(2);
        });
    });

    describe("stop", () => {
        it("fades the output out from where it is, then stops and disconnects every node afterwards", () => {
            const { chain, out, hiss, rumble, wobble, ...rest } = build(0.5);
            out.gain.value = 0.7;
            context.currentTime = 4;

            chain.stop();

            expect(out.gain.cancelScheduledValues).toHaveBeenCalledWith(4);
            expect(out.gain.setValueAtTime).toHaveBeenLastCalledWith(0.7, 4);
            expect(out.gain.setTargetAtTime).toHaveBeenCalledWith(0, 4, 0.15);
            const everything = [
                out,
                hiss,
                rumble,
                wobble,
                ...Object.values(rest).filter((node) => "disconnect" in node),
            ];
            everything.forEach((node) => expect(node.disconnect).not.toHaveBeenCalled());
            [hiss, rumble, wobble].forEach((node) => expect(node.stop).not.toHaveBeenCalled());

            vi.advanceTimersByTime(1199);
            [hiss, rumble, wobble].forEach((node) => expect(node.stop).not.toHaveBeenCalled());

            vi.advanceTimersByTime(1);
            [hiss, rumble, wobble].forEach((node) => expect(node.stop).toHaveBeenCalledOnce());
            everything.forEach((node) => expect(node.disconnect).toHaveBeenCalled());
        });

        it("still disconnects everything when a node refuses to stop or the fade cannot be scheduled", () => {
            const { chain, out, hiss, rumble, drops } = build(0.5);
            hiss.stop.mockImplementation(() => {
                throw new Error("already stopped");
            });
            out.gain.cancelScheduledValues.mockImplementation(() => {
                throw new Error("closed");
            });

            expect(() => chain.stop()).not.toThrow();
            vi.advanceTimersByTime(1200);

            expect(rumble.stop).toHaveBeenCalled();
            expect(drops.disconnect).toHaveBeenCalled();
        });
    });
});
