import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { FakeAudioBuffer, FakeAudioContext } from "../test-utils/fake-audio-context";
import type { FakeBufferSource, FakeGain, FakeOscillator, FakePanner } from "../test-utils/fake-audio-context";
import type { AudioEngine } from "./audio-engine";
import type { RainPacket } from "./rain-chirps";
import type { RoomSlice } from "./rain-room";
import { createRainSoundChain } from "./rain-sound-chain";

const packet: RainPacket = {
    time: 5,
    square: false,
    peak: 0.06,
    pan: -0.5,
    chirps: [
        { time: 5, frequency: 2000, decay: 0.01 },
        { time: 5.03, frequency: 3000, decay: 0.012 },
        { time: 5.06, frequency: 2000, decay: 0.008 },
    ],
};

const slice: RoomSlice = { time: 8, offset: 12.5, length: 7, rate: 1.01 };

describe("createRainSoundChain", () => {
    let context: FakeAudioContext;
    let master: FakeGain;
    let room: AudioBuffer;
    let boom: AudioBuffer;

    const build = (intensity: number) => {
        const chain = createRainSoundChain({ context, output: master } as unknown as AudioEngine, intensity);
        const [out, level, chirps, bus, feedback, wet] = context.gains.slice(1);
        const [tone, highpass, echoTone] = context.filters;
        const [delay] = context.delays;

        return { chain, out, level, chirps, bus, feedback, wet, tone, highpass, echoTone, delay };
    };

    beforeEach(() => {
        vi.useFakeTimers();
        FakeAudioContext.reset();
        context = new FakeAudioContext();
        context.currentTime = 2;
        master = context.createGain();
        room = new FakeAudioBuffer(2, 34 * 8000, 8000) as unknown as AudioBuffer;
        boom = new FakeAudioBuffer(1, 5 * 8000, 8000) as unknown as AudioBuffer;
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    describe("the output", () => {
        it("fades in over 50 milliseconds into the master gain, so the boom is not held back", () => {
            const { out } = build(0.5);

            expect(out.gain.setValueAtTime).toHaveBeenCalledWith(0.0001, 2);
            expect(out.gain.linearRampToValueAtTime).toHaveBeenCalledWith(expect.any(Number), expect.closeTo(2.05, 10));
            expect(out.connected).toEqual([master]);
        });

        it("fades in to 3.42 dB of makeup gain, the lift the listening page's limiter gave everything it carried", () => {
            const { out } = build(0.5);

            expect(out.gain.linearRampToValueAtTime).toHaveBeenCalledWith(expect.closeTo(1.4825, 3), expect.anything());
        });
    });

    describe("the room's tone and level", () => {
        it("is a lowpass at 5000 + 11000 times the intensity and a gain of 0.85 + 0.45 times it", () => {
            const { tone, level, out } = build(0.5);

            expect(tone.type).toBe("lowpass");
            expect(tone.frequency.value).toBe(10500);
            expect(level.gain.value).toBeCloseTo(1.075, 10);
            expect(tone.connected).toEqual([level]);
            expect(level.connected).toEqual([out]);
        });

        it("is brighter and louder the harder it rains", () => {
            const shower = build(0.2);
            const showerTone = shower.tone.frequency.value;
            const showerLevel = shower.level.gain.value;
            context = new FakeAudioContext();
            master = context.createGain();
            const downpour = build(1);

            expect(downpour.tone.frequency.value).toBeGreaterThan(showerTone);
            expect(downpour.level.gain.value).toBeGreaterThan(showerLevel);
        });
    });

    describe("the chirps' bus", () => {
        it("goes through a 900 Hz highpass into a bus at 0.45 and on to the output", () => {
            const { chirps, highpass, bus, out } = build(0.5);

            expect(highpass.type).toBe("highpass");
            expect(highpass.frequency.value).toBe(900);
            expect(bus.gain.value).toBe(0.45);
            expect(chirps.connected).toEqual([highpass]);
            expect(highpass.connected).toContain(bus);
            expect(bus.connected).toEqual([out]);
        });

        it("has an echo: a 0.11 s delay with 0.25 feedback through a 5 kHz lowpass, 0.3 of it back into the bus", () => {
            const { highpass, delay, echoTone, feedback, wet, bus } = build(0.5);

            expect(highpass.connected).toEqual(expect.arrayContaining([bus, delay]));
            expect(delay.delayTime.value).toBe(0.11);
            expect(delay.connected).toEqual([echoTone]);
            expect(echoTone.type).toBe("lowpass");
            expect(echoTone.frequency.value).toBe(5000);
            expect(echoTone.connected).toEqual(expect.arrayContaining([feedback, wet]));
            expect(feedback.gain.value).toBe(0.25);
            expect(feedback.connected).toEqual([delay]);
            expect(wet.gain.value).toBe(0.3);
            expect(wet.connected).toEqual([bus]);
        });
    });

    describe("playPacket", () => {
        it("plays one oscillator for each chirp, sine or square, at its tone and time, ending a little after its decay", () => {
            const { chain } = build(0.5);

            chain.playPacket(packet);
            chain.playPacket({ ...packet, square: true });

            const [first, second, third, squareFirst] = context.oscillators;
            expect(context.oscillators).toHaveLength(6);
            expect(first.type).toBe("sine");
            expect(squareFirst.type).toBe("square");
            expect([first, second, third].map((oscillator) => oscillator.frequency.value)).toEqual([2000, 3000, 2000]);
            expect(second.start).toHaveBeenCalledWith(5.03);
            expect(second.stop).toHaveBeenCalledWith(expect.closeTo(5.052, 10));
        });

        it("gives each chirp a 1 ms attack to the packet's peak and an exponential decay to silence", () => {
            const { chain } = build(0.5);

            chain.playPacket(packet);

            const gain = context.gains[context.gains.length - 3] as FakeGain;
            expect(gain.gain.setValueAtTime).toHaveBeenCalledWith(0.0001, 5);
            expect(gain.gain.linearRampToValueAtTime).toHaveBeenCalledWith(0.06, expect.closeTo(5.001, 10));
            expect(gain.gain.exponentialRampToValueAtTime).toHaveBeenCalledWith(0.0001, expect.closeTo(5.01, 10));
        });

        it("pans all of a packet together, into the chirps' bus", () => {
            const { chain, chirps } = build(0.5);

            chain.playPacket(packet);

            const panner = context.panners[0] as FakePanner;
            expect(context.panners).toHaveLength(1);
            expect(panner.pan.value).toBe(-0.5);
            expect(panner.connected).toEqual([chirps]);
            context.oscillators.forEach((oscillator) => {
                const gain = oscillator.connected[0] as FakeGain;

                expect(gain.connected).toEqual([panner]);
            });
        });

        it("lets go of each chirp's gain as it ends, and of the panner when the last one has", () => {
            const { chain } = build(0.5);
            chain.playPacket(packet);
            const [first, second, third] = context.oscillators as FakeOscillator[];

            first.onended?.();
            expect(first.disconnect).toHaveBeenCalled();
            expect((first.connected[0] as FakeGain).disconnect).toHaveBeenCalled();
            second.onended?.();
            expect(context.panners[0].disconnect).not.toHaveBeenCalled();
            third.onended?.();

            expect(context.panners[0].disconnect).toHaveBeenCalled();
        });
    });

    describe("playSlice", () => {
        it("plays the room file from the slice's offset, at its rate, through the room's tone", () => {
            const { chain, tone } = build(0.5);

            chain.playSlice(room, slice);

            const source = context.sources[0] as FakeBufferSource;
            const gain = source.connected[0] as FakeGain;
            expect(source.buffer).toBe(room);
            expect(source.playbackRate.value).toBe(1.01);
            expect(source.start).toHaveBeenCalledWith(8, 12.5);
            expect(source.stop).toHaveBeenCalledWith(expect.closeTo(15.05, 10));
            expect(gain.connected).toEqual([tone]);
        });

        it("fades each slice in and out over 1.5 seconds with equal-power curves", () => {
            const { chain } = build(0.5);

            chain.playSlice(room, slice);

            const gain = (context.sources[0] as FakeBufferSource).connected[0] as FakeGain;
            const [rising, falling] = gain.gain.setValueCurveAtTime.mock.calls;
            expect(rising[1]).toBe(8);
            expect(rising[2]).toBe(1.5);
            expect(falling[1]).toBeCloseTo(13.5, 10);
            expect(falling[2]).toBe(1.5);
            const [up, down] = [rising[0] as Float32Array, falling[0] as Float32Array];
            expect(up).toHaveLength(64);
            expect(up[0]).toBe(0);
            expect(down[0]).toBeCloseTo(1, 10);
            up.forEach((value, index) => expect(value ** 2 + down[index] ** 2).toBeCloseTo(1, 5));
        });

        it("lets go of the slice's gain when it ends", () => {
            const { chain } = build(0.5);
            chain.playSlice(room, slice);
            const source = context.sources[0] as FakeBufferSource;

            source.onended?.();

            expect(source.disconnect).toHaveBeenCalled();
            expect((source.connected[0] as FakeGain).disconnect).toHaveBeenCalled();
        });
    });

    describe("playBoom", () => {
        it("plays the boom once at its time, straight into the output at unity gain", () => {
            const { chain, out } = build(0.5);

            chain.playBoom(boom, 4.05);

            const source = context.sources[0] as FakeBufferSource;
            expect(source.buffer).toBe(boom);
            expect(source.loop).toBe(false);
            expect(source.start).toHaveBeenCalledWith(4.05);
            expect(source.connected).toEqual([out]);
        });

        it("lets go of the boom when it ends", () => {
            const { chain } = build(0.5);
            chain.playBoom(boom, 4);

            (context.sources[0] as FakeBufferSource).onended?.();

            expect(context.sources[0].disconnect).toHaveBeenCalled();
        });
    });

    describe("setIntensity", () => {
        it("glides the room's tone and level to the new intensity, without a restart", () => {
            const { chain, tone, level } = build(0.2);
            chain.playSlice(room, slice);
            context.currentTime = 10;

            chain.setIntensity(1);

            expect(tone.frequency.setTargetAtTime).toHaveBeenCalledWith(16000, 10, 0.4);
            expect(level.gain.setTargetAtTime).toHaveBeenCalledWith(1.3, 10, 0.4);
            expect(context.sources).toHaveLength(1);
            expect(context.sources[0].start).toHaveBeenCalledTimes(1);
        });
    });

    describe("stop", () => {
        it("fades the output out from where it is, then stops and disconnects every node afterwards", () => {
            const built = build(0.5);
            const { chain, out } = built;
            out.gain.value = 0.7;
            chain.playPacket(packet);
            chain.playSlice(room, slice);
            chain.playBoom(boom, 4);
            context.currentTime = 4;

            chain.stop();

            expect(out.gain.cancelScheduledValues).toHaveBeenCalledWith(4);
            expect(out.gain.setValueAtTime).toHaveBeenLastCalledWith(0.7, 4);
            expect(out.gain.setTargetAtTime).toHaveBeenCalledWith(0, 4, 0.15);
            const everything = [...context.gains.slice(1), ...context.filters, ...context.delays, ...context.panners];
            const sources = [...context.sources, ...context.oscillators];
            [...everything, ...sources].forEach((node) => expect(node.disconnect).not.toHaveBeenCalled());
            const [slicePlayed, boomPlayed] = context.sources;
            expect(slicePlayed.stop).toHaveBeenCalledTimes(1);
            expect(boomPlayed.stop).not.toHaveBeenCalled();
            context.oscillators.forEach((node) => expect(node.stop).toHaveBeenCalledTimes(1));

            vi.advanceTimersByTime(1199);
            expect(slicePlayed.stop).toHaveBeenCalledTimes(1);
            expect(boomPlayed.stop).not.toHaveBeenCalled();

            vi.advanceTimersByTime(1);
            expect(slicePlayed.stop).toHaveBeenCalledTimes(2);
            expect(boomPlayed.stop).toHaveBeenCalledTimes(1);
            context.oscillators.forEach((node) => expect(node.stop).toHaveBeenCalledTimes(2));
            [...everything, ...sources].forEach((node) => expect(node.disconnect).toHaveBeenCalled());
        });

        it("leaves nothing connected for a source that already ended", () => {
            const { chain } = build(0.5);
            chain.playSlice(room, slice);
            const source = context.sources[0] as FakeBufferSource;
            source.onended?.();
            source.disconnect.mockClear();

            chain.stop();
            vi.advanceTimersByTime(1200);

            expect(source.disconnect).not.toHaveBeenCalled();
            expect(source.stop).toHaveBeenCalledTimes(1);
        });

        it("lets go of a panner only once: not again when it stops after the packet ended", () => {
            const { chain } = build(0.5);
            chain.playPacket(packet);
            context.oscillators.forEach((oscillator) => oscillator.onended?.());

            chain.stop();
            vi.advanceTimersByTime(1200);

            expect(context.panners[0].disconnect).toHaveBeenCalledTimes(1);
        });

        it("still disconnects everything when a node refuses to stop or the fade cannot be scheduled", () => {
            const { chain, out, level } = build(0.5);
            chain.playSlice(room, slice);
            chain.playBoom(boom, 4);
            context.sources[0].stop.mockImplementation(() => {
                throw new Error("already stopped");
            });
            out.gain.cancelScheduledValues.mockImplementation(() => {
                throw new Error("closed");
            });

            expect(() => chain.stop()).not.toThrow();
            vi.advanceTimersByTime(1200);

            expect(context.sources[1].stop).toHaveBeenCalled();
            expect(level.disconnect).toHaveBeenCalled();
        });
    });
});
