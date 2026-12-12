import { describe, it, expect } from "vitest";
import {
    BASE_FREQUENCY,
    FIFTH,
    MAX_CHIRP_DECAY,
    MAX_CHIRPS,
    MAX_OCTAVES,
    MAX_STEP,
    MAX_WINDOW,
    MIN_CHIRPS,
    MIN_CHIRP_DECAY,
    MIN_STEP,
    PACKETS_PER_SECOND,
    SINE_PEAK,
    SQUARE_PEAK,
    createCodeChirpGenerator,
} from "./code-chirps";
import type { CodePacket } from "./code-chirps";
import { MUSIC_INTENSITY, MUSIC_SPREAD } from "./matrix-background-music-level";
import { createSeededRandom } from "./seeded-random";

const packetsOver = (seed: number, seconds: number) => {
    const generator = createCodeChirpGenerator(createSeededRandom(seed));
    const packets: CodePacket[] = [];

    for (let from = 0; from < seconds; from += 5) {
        packets.push(...generator.packetsBetween(from, Math.min(from + 5, seconds)));
    }

    return packets;
};

describe("code chirps", () => {
    describe("the music's one level", () => {
        it("is Classic's: an intensity of 0.28, so 4.02 packets a second of 3 to 10 chirps", () => {
            expect(MUSIC_INTENSITY).toBeCloseTo(0.28, 10);
            expect(PACKETS_PER_SECOND).toBeCloseTo(1.5 + 9 * 0.28, 10);
            expect(PACKETS_PER_SECOND).toBeCloseTo(4.02, 10);
            expect(MIN_CHIRPS).toBe(3);
            expect(MAX_CHIRPS).toBe(10);
            expect(MUSIC_SPREAD).toBe(0.9);
        });
    });

    describe("every packet", () => {
        it("stays within fixed finite bounds, whatever the seed", () => {
            for (let seed = 0; seed < 40; seed += 1) {
                packetsOver(seed, 5).forEach((packet) => {
                    expect(Math.abs(packet.pan)).toBeLessThanOrEqual(MUSIC_SPREAD);
                    expect(packet.peak).toBeGreaterThanOrEqual(0.3 * (packet.square ? SQUARE_PEAK : SINE_PEAK));
                    expect(packet.peak).toBeLessThanOrEqual(packet.square ? SQUARE_PEAK : SINE_PEAK);
                    expect(packet.chirps.length).toBeGreaterThanOrEqual(MIN_CHIRPS);
                    expect(packet.chirps.length).toBeLessThanOrEqual(MAX_CHIRPS);
                    expect(Number.isFinite(packet.time)).toBe(true);
                });
            }
        });

        it("has chirps a few milliseconds apart, at the packet's own step, each dying away within 18 ms", () => {
            packetsOver(2, 60).forEach((packet) => {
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
            const packets = packetsOver(3, 60);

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
            const packets = packetsOver(4, 400);
            const squares = packets.filter((packet) => packet.square);

            expect(squares.length / packets.length).toBeGreaterThan(0.2);
            expect(squares.length / packets.length).toBeLessThan(0.3);
            expect(Math.max(...squares.map((packet) => packet.peak))).toBeLessThanOrEqual(SQUARE_PEAK);
            expect(
                Math.max(...packets.filter((packet) => !packet.square).map((packet) => packet.peak)),
            ).toBeGreaterThan(SQUARE_PEAK);
        });

        it("uses the whole range of counts, peaks and sides, up to the full stereo spread", () => {
            const packets = packetsOver(5, 400);
            const sines = packets.filter((packet) => !packet.square);

            expect(Math.max(...packets.map((packet) => packet.chirps.length))).toBe(MAX_CHIRPS);
            expect(Math.min(...packets.map((packet) => packet.chirps.length))).toBe(MIN_CHIRPS);
            expect(Math.min(...sines.map((packet) => packet.peak))).toBeLessThan(0.4 * SINE_PEAK);
            expect(Math.max(...sines.map((packet) => packet.peak))).toBeGreaterThan(0.95 * SINE_PEAK);
            expect(Math.min(...packets.map((packet) => packet.pan))).toBeLessThan(-0.8);
            expect(Math.max(...packets.map((packet) => packet.pan))).toBeGreaterThan(0.8);
        });

        it("lands on both sides", () => {
            const pans = packetsOver(8, 30).map((packet) => packet.pan);

            expect(pans.some((pan) => pan < 0)).toBe(true);
            expect(pans.some((pan) => pan > 0)).toBe(true);
        });
    });

    describe("arrivals", () => {
        it("all lie inside the window asked for, in order", () => {
            const packets = createCodeChirpGenerator(createSeededRandom(7)).packetsBetween(12, 14);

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
            expect(createCodeChirpGenerator(createSeededRandom(1)).packetsBetween(3, 4)[0].time).toBe(3);
        });

        it("are the same for the same seed, and different for another", () => {
            expect(packetsOver(8, 20)).toEqual(packetsOver(8, 20));
            expect(packetsOver(8, 20)).not.toEqual(packetsOver(9, 20));
        });

        it("come at 4.02 a second over a long window", () => {
            const seconds = 600;
            const packets = packetsOver(11, seconds);

            expect(packets.length / seconds).toBeGreaterThan(PACKETS_PER_SECOND * 0.9);
            expect(packets.length / seconds).toBeLessThan(PACKETS_PER_SECOND * 1.1);
        });

        it("keep that rate in chunks of any size", () => {
            const generator = createCodeChirpGenerator(createSeededRandom(12));
            const packets: CodePacket[] = [];

            for (let from = 0; from < 300; from += 0.3) {
                packets.push(...generator.packetsBetween(from, from + 0.3));
            }

            expect(packets.length / 300).toBeLessThan(PACKETS_PER_SECOND * 1.1);
            expect(packets.length / 300).toBeGreaterThan(PACKETS_PER_SECOND * 0.9);
        });

        it("fall on exponential gaps: some gaps are short and some are several times the mean", () => {
            const times = packetsOver(13, 200).map((packet) => packet.time);
            const gaps = times.slice(1).map((time, index) => time - times[index]);
            const mean = gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length;

            expect(Math.min(...gaps)).toBeLessThan(mean / 5);
            expect(Math.max(...gaps)).toBeGreaterThan(mean * 3);
        });

        it("continue across calls without a gap, a repeat or a packet in the past", () => {
            const whole = packetsOver(14, 10);
            const generator = createCodeChirpGenerator(createSeededRandom(14));
            const parts = [
                ...generator.packetsBetween(0, 2.5),
                ...generator.packetsBetween(2.5, 6),
                ...generator.packetsBetween(6, 10),
            ];

            expect(parts.map((packet) => packet.time)).toEqual(whole.map((packet) => packet.time));
        });

        it("skip ahead rather than catch up when the clock has run on", () => {
            const generator = createCodeChirpGenerator(createSeededRandom(15));
            generator.packetsBetween(0, 1);

            const packets = generator.packetsBetween(50, 51);

            expect(packets.length).toBeGreaterThan(0);
            expect(packets.every((packet) => packet.time >= 50)).toBe(true);
        });

        it("cover at most 10 seconds in one call", () => {
            const packets = createCodeChirpGenerator(createSeededRandom(16)).packetsBetween(0, 1000);

            expect(packets.length).toBeGreaterThan(0);
            expect(Math.max(...packets.map((packet) => packet.time))).toBeLessThan(MAX_WINDOW);
        });

        it.each([
            ["an empty window", 5, 5],
            ["a backwards window", 5, 4],
            ["a window that is not a number", Number.NaN, 4],
            ["a window that never ends", 0, Number.POSITIVE_INFINITY],
        ])("make none for %s", (_, from, to) => {
            expect(createCodeChirpGenerator(createSeededRandom(18)).packetsBetween(from, to)).toEqual([]);
        });

        it("recover from a window that is not a number, and carry on from where they were", () => {
            const generator = createCodeChirpGenerator(createSeededRandom(19));
            generator.packetsBetween(0, 1);

            generator.packetsBetween(Number.NaN, 2);
            const packets = generator.packetsBetween(2, 4);

            expect(packets.length).toBeGreaterThan(0);
            expect(packets.every((packet) => packet.time >= 2 && packet.time < 4)).toBe(true);
        });

        it.each([
            ["backwards", 5, 4],
            ["empty", 5, 5],
        ])("leave the generator where it was after a %s window", (_, from, to) => {
            const generator = createCodeChirpGenerator(createSeededRandom(21));

            generator.packetsBetween(from, to);
            const packets = generator.packetsBetween(0, 1);

            expect(packets.length).toBeGreaterThan(0);
            expect(packets[0].time).toBe(0);
        });

        it("end at the end of the window, which is not part of it", () => {
            const packets = createCodeChirpGenerator(() => 0).packetsBetween(0, 0.001);

            expect(packets.map((packet) => packet.time)).toEqual([0, 0.0005]);
        });

        it("cannot loop forever, even on a random source that always answers 0", () => {
            const packets = createCodeChirpGenerator(() => 0).packetsBetween(0, 1);

            expect(packets.length).toBeGreaterThan(0);
            expect(packets.length).toBeLessThanOrEqual(2001);
        });
    });
});
