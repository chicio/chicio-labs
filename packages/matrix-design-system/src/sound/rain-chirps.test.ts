import { describe, it, expect } from "vitest";
import {
    BASE_FREQUENCY,
    FIFTH,
    MAX_CHIRP_DECAY,
    MAX_OCTAVES,
    MAX_PACKETS_PER_SECOND,
    MAX_STEP,
    MAX_WINDOW,
    MIN_CHIRPS,
    MIN_CHIRP_DECAY,
    MIN_PACKETS_PER_SECOND,
    MIN_STEP,
    SINE_PEAK,
    SQUARE_PEAK,
    createRainChirpGenerator,
    packetsPerSecond,
} from "./rain-chirps";
import type { RainPacket } from "./rain-chirps";
import { MAX_SPREAD, rainIntensity, rainSpread, sanitizeRainInput } from "./rain-intensity";
import { createSeededRandom } from "./seeded-random";
import type { RainSoundInput } from "../state/rain-sound/rain-sound-falling";
import { MATRIX_RAIN_DEFAULTS } from "../state/matrix-rain/matrix-settings";

const grid = (values: number[]): RainSoundInput[] =>
    values.flatMap((stepRate) =>
        values.flatMap((density) => values.map((columns) => ({ stepRate, density, columns }))),
    );

const extremes = grid([-1, 0, 1, 20, 1e9, Number.NaN, Number.POSITIVE_INFINITY]);

const classic: RainSoundInput = {
    stepRate: MATRIX_RAIN_DEFAULTS.rain.stepRate,
    density: MATRIX_RAIN_DEFAULTS.rain.density,
    columns: 60,
};

const packetsOver = (input: RainSoundInput, seed: number, seconds: number) => {
    const generator = createRainChirpGenerator(createSeededRandom(seed));
    const packets: RainPacket[] = [];

    for (let from = 0; from < seconds; from += 5) {
        packets.push(...generator.packetsBetween(input, from, Math.min(from + 5, seconds)));
    }

    return packets;
};

describe("rain chirps", () => {
    describe("packetsPerSecond", () => {
        it("is 1.5 plus 9 for each unit of intensity", () => {
            expect(packetsPerSecond(0.2)).toBeCloseTo(3.3, 10);
            expect(packetsPerSecond(1)).toBe(10.5);
            expect(MIN_PACKETS_PER_SECOND).toBeCloseTo(3.3, 10);
            expect(MAX_PACKETS_PER_SECOND).toBe(10.5);
        });
    });

    describe("every packet, for any input", () => {
        it("stays within fixed finite bounds", () => {
            extremes.forEach((input) => {
                const sanitized = sanitizeRainInput(input);
                const intensity = rainIntensity(sanitized);
                const spread = rainSpread(sanitized.columns);

                packetsOver(input, 1, 1).forEach((packet) => {
                    expect(Math.abs(packet.pan)).toBeLessThanOrEqual(spread);
                    expect(Math.abs(packet.pan)).toBeLessThanOrEqual(MAX_SPREAD);
                    expect(packet.peak).toBeGreaterThanOrEqual(0.3 * (packet.square ? SQUARE_PEAK : SINE_PEAK));
                    expect(packet.peak).toBeLessThanOrEqual(packet.square ? SQUARE_PEAK : SINE_PEAK);
                    expect(packet.chirps.length).toBeGreaterThanOrEqual(MIN_CHIRPS);
                    expect(packet.chirps.length).toBeLessThanOrEqual(MIN_CHIRPS + Math.floor(5 + 8 * intensity));
                });
            });
        });

        it("has chirps a few milliseconds apart, at the packet's own step, each dying away within 18 ms", () => {
            packetsOver(classic, 2, 60).forEach((packet) => {
                const [first, second] = packet.chirps;

                expect(first.time).toBe(packet.time);
                const step = second.time - first.time;
                expect(step).toBeGreaterThanOrEqual(MIN_STEP);
                expect(step).toBeLessThanOrEqual(MAX_STEP);
                packet.chirps.forEach((chirp, index) => {
                    expect(chirp.time).toBeCloseTo(packet.time + index * step, 10);
                    expect(chirp.decay).toBeGreaterThanOrEqual(MIN_CHIRP_DECAY);
                    expect(chirp.decay).toBeLessThanOrEqual(MAX_CHIRP_DECAY);
                });
            });
        });

        it("uses two tones a packet: a base 1400 Hz up to 2.2 octaves, or a fifth above it", () => {
            const packets = packetsOver(classic, 3, 60);

            packets.forEach((packet) => {
                const tones = [...new Set(packet.chirps.map((chirp) => chirp.frequency))].sort((x, y) => x - y);

                expect(tones.length).toBeLessThanOrEqual(2);
                tones.forEach((tone) => {
                    expect(tone).toBeGreaterThanOrEqual(BASE_FREQUENCY);
                    expect(tone).toBeLessThanOrEqual(BASE_FREQUENCY * 2 ** MAX_OCTAVES * FIFTH);
                });

                if (tones.length === 2) {
                    expect(tones[1] / tones[0]).toBeCloseTo(FIFTH, 10);
                }
            });
            expect(packets.some((packet) => new Set(packet.chirps.map((chirp) => chirp.frequency)).size === 2)).toBe(
                true,
            );
            const tops = packets.map((packet) => Math.max(...packet.chirps.map((chirp) => chirp.frequency)));
            expect(Math.max(...tops) / Math.min(...tops)).toBeGreaterThan(3);
        });

        it("makes about a quarter of the packets square waves at half the level", () => {
            const packets = packetsOver({ stepRate: 60, density: 0, columns: 60 }, 4, 200);
            const squares = packets.filter((packet) => packet.square);

            expect(squares.length / packets.length).toBeGreaterThan(0.2);
            expect(squares.length / packets.length).toBeLessThan(0.3);
            expect(Math.max(...squares.map((packet) => packet.peak))).toBeLessThanOrEqual(SQUARE_PEAK);
            expect(
                Math.max(...packets.filter((packet) => !packet.square).map((packet) => packet.peak)),
            ).toBeGreaterThan(SQUARE_PEAK);
        });

        it("uses the whole range of counts, peaks and sides", () => {
            const packets = packetsOver({ stepRate: 60, density: 0, columns: 100 }, 5, 200);
            const sines = packets.filter((packet) => !packet.square);

            expect(Math.max(...packets.map((packet) => packet.chirps.length))).toBe(MIN_CHIRPS + 12);
            expect(Math.min(...packets.map((packet) => packet.chirps.length))).toBe(MIN_CHIRPS);
            expect(Math.min(...sines.map((packet) => packet.peak))).toBeLessThan(0.4 * SINE_PEAK);
            expect(Math.max(...sines.map((packet) => packet.peak))).toBeGreaterThan(0.95 * SINE_PEAK);
            expect(Math.min(...packets.map((packet) => packet.pan))).toBeLessThan(-0.8);
            expect(Math.max(...packets.map((packet) => packet.pan))).toBeGreaterThan(0.8);
        });

        it("longer packets in a downpour than in a shower", () => {
            const mean = (input: RainSoundInput) => {
                const packets = packetsOver(input, 6, 200);

                return packets.reduce((sum, packet) => sum + packet.chirps.length, 0) / packets.length;
            };

            expect(mean({ stepRate: 60, density: 0, columns: 60 })).toBeGreaterThan(
                mean({ stepRate: 1, density: 0.99, columns: 60 }) + 3,
            );
        });

        it("spread wider with more Columns and never past 0.9", () => {
            const widest = (columns: number) =>
                Math.max(...packetsOver({ ...classic, columns }, 7, 100).map((packet) => Math.abs(packet.pan)));

            expect(widest(5)).toBeLessThanOrEqual(0.18);
            expect(widest(25)).toBeLessThanOrEqual(0.45);
            expect(widest(25)).toBeGreaterThan(widest(5));
            expect(widest(500)).toBeGreaterThan(widest(25));
            expect(widest(500)).toBeLessThanOrEqual(0.9);
        });

        it("land on both sides", () => {
            const pans = packetsOver(classic, 8, 30).map((packet) => packet.pan);

            expect(pans.some((pan) => pan < 0)).toBe(true);
            expect(pans.some((pan) => pan > 0)).toBe(true);
        });
    });

    describe("arrivals", () => {
        it("all lie inside the window asked for, in order", () => {
            const packets = createRainChirpGenerator(createSeededRandom(7)).packetsBetween(classic, 12, 14);

            expect(packets.length).toBeGreaterThan(0);
            packets.forEach((packet) => {
                expect(packet.time).toBeGreaterThanOrEqual(12);
                expect(packet.time).toBeLessThan(14);
            });
            expect(packets.map((packet) => packet.time)).toEqual(
                packets.map((packet) => packet.time).sort((a, b) => a - b),
            );
        });

        it("start at once: the first packet is at the start of the first window", () => {
            expect(createRainChirpGenerator(createSeededRandom(1)).packetsBetween(classic, 3, 4)[0].time).toBe(3);
        });

        it("are the same for the same seed, and different for another", () => {
            expect(packetsOver(classic, 8, 20)).toEqual(packetsOver(classic, 8, 20));
            expect(packetsOver(classic, 8, 20)).not.toEqual(packetsOver(classic, 9, 20));
        });

        it.each([
            ["a shower", { stepRate: 1, density: 0.99, columns: 60 }, MIN_PACKETS_PER_SECOND],
            ["Classic", classic, packetsPerSecond(rainIntensity(classic))],
            ["a downpour", { stepRate: 60, density: 0, columns: 60 }, MAX_PACKETS_PER_SECOND],
        ])("come at the rate of %s over a long window", (_, input, perSecond) => {
            const seconds = 600;
            const packets = packetsOver(input, 11, seconds);

            expect(packets.length / seconds).toBeGreaterThan(perSecond * 0.9);
            expect(packets.length / seconds).toBeLessThan(perSecond * 1.1);
        });

        it("never come faster than the bound for the intensity, in any window, in chunks of any size", () => {
            const generator = createRainChirpGenerator(createSeededRandom(12));
            const packets: RainPacket[] = [];

            for (let from = 0; from < 300; from += 0.3) {
                packets.push(...generator.packetsBetween(classic, from, from + 0.3));
            }

            expect(packets.length / 300).toBeLessThan(MAX_PACKETS_PER_SECOND * 1.1);
            expect(packets.length / 300).toBeGreaterThan(packetsPerSecond(rainIntensity(classic)) * 0.9);
        });

        it("fall on exponential gaps: some gaps are short and some are several times the mean", () => {
            const times = packetsOver(classic, 13, 200).map((packet) => packet.time);
            const gaps = times.slice(1).map((time, index) => time - times[index]);
            const mean = gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length;

            expect(Math.min(...gaps)).toBeLessThan(mean / 5);
            expect(Math.max(...gaps)).toBeGreaterThan(mean * 3);
        });

        it("continue across calls without a gap, a repeat or a packet in the past", () => {
            const whole = packetsOver(classic, 14, 10);
            const generator = createRainChirpGenerator(createSeededRandom(14));
            const parts = [
                ...generator.packetsBetween(classic, 0, 2.5),
                ...generator.packetsBetween(classic, 2.5, 6),
                ...generator.packetsBetween(classic, 6, 10),
            ];

            expect(parts.map((packet) => packet.time)).toEqual(whole.map((packet) => packet.time));
        });

        it("skip ahead rather than catch up when the clock has run on", () => {
            const generator = createRainChirpGenerator(createSeededRandom(15));
            generator.packetsBetween(classic, 0, 1);

            const packets = generator.packetsBetween(classic, 50, 51);

            expect(packets.length).toBeGreaterThan(0);
            expect(packets.every((packet) => packet.time >= 50)).toBe(true);
        });

        it("cover at most 10 seconds in one call", () => {
            const packets = createRainChirpGenerator(createSeededRandom(16)).packetsBetween(classic, 0, 1000);

            expect(packets.length).toBeGreaterThan(0);
            expect(Math.max(...packets.map((packet) => packet.time))).toBeLessThan(MAX_WINDOW);
        });

        it("follow the rain as it changes between calls", () => {
            const generator = createRainChirpGenerator(createSeededRandom(17));
            const shower = generator.packetsBetween({ stepRate: 1, density: 0.99, columns: 60 }, 0, 60).length;
            const downpour = generator.packetsBetween({ stepRate: 60, density: 0, columns: 60 }, 60, 120).length;

            expect(downpour).toBeGreaterThan(shower * 2);
        });

        it.each([
            ["an empty window", 5, 5],
            ["a backwards window", 5, 4],
            ["a window that is not a number", Number.NaN, 4],
            ["a window that never ends", 0, Number.POSITIVE_INFINITY],
        ])("make none for %s", (_, from, to) => {
            expect(createRainChirpGenerator(createSeededRandom(18)).packetsBetween(classic, from, to)).toEqual([]);
        });

        it("recover from a window that is not a number, and carry on from where they were", () => {
            const generator = createRainChirpGenerator(createSeededRandom(19));
            generator.packetsBetween(classic, 0, 1);

            generator.packetsBetween(classic, Number.NaN, 2);
            const packets = generator.packetsBetween(classic, 2, 4);

            expect(packets.length).toBeGreaterThan(0);
            expect(packets.every((packet) => packet.time >= 2 && packet.time < 4)).toBe(true);
        });

        it.each([
            ["backwards", 5, 4],
            ["empty", 5, 5],
        ])("leave the generator where it was after a %s window", (_, from, to) => {
            const generator = createRainChirpGenerator(createSeededRandom(21));

            generator.packetsBetween(classic, from, to);
            const packets = generator.packetsBetween(classic, 0, 1);

            expect(packets.length).toBeGreaterThan(0);
            expect(packets[0].time).toBe(0);
        });

        it("end at the end of the window, which is not part of it", () => {
            const packets = createRainChirpGenerator(() => 0).packetsBetween(classic, 0, 0.001);

            expect(packets.map((packet) => packet.time)).toEqual([0, 0.0005]);
        });

        it("cannot loop forever, even on a random source that always answers 0", () => {
            const packets = createRainChirpGenerator(() => 0).packetsBetween(classic, 0, 1);

            expect(packets.length).toBeGreaterThan(0);
            expect(packets.length).toBeLessThanOrEqual(2001);
        });
    });
});
