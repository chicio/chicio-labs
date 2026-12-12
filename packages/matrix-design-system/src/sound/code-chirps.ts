import { MUSIC_INTENSITY, MUSIC_SPREAD } from "./matrix-background-music-level";

/** One short beep of a packet: a tone that starts, and dies away within a few milliseconds. */
export interface CodeChirp {
    /** When the chirp starts, on the clock the caller passes in (seconds). */
    time: number;
    /** The tone, in Hz: the packet's base tone or a fifth above it. */
    frequency: number;
    /** Seconds the chirp takes to die away. */
    decay: number;
}

/** A burst of chirps arriving together: the data on the screens. All of a packet goes to one side of the stereo field. */
export interface CodePacket {
    /** When the packet starts (seconds). */
    time: number;
    /** A square wave (harder, at half the level) rather than a sine. */
    square: boolean;
    /** 0..1 peak of every chirp of the packet, before the chirps' bus and the master gain. */
    peak: number;
    /** -1 (left) .. 1 (right). */
    pan: number;
    chirps: CodeChirp[];
}

export const PACKETS_PER_SECOND = 1.5 + 9 * MUSIC_INTENSITY;
export const MIN_CHIRPS = 3;
const COUNT_SPREAD = 5 + 8 * MUSIC_INTENSITY;
export const MAX_CHIRPS = MIN_CHIRPS + Math.floor(COUNT_SPREAD);
export const MIN_STEP = 0.018;
export const MAX_STEP = 0.048;
export const MIN_CHIRP_DECAY = 0.006;
export const MAX_CHIRP_DECAY = 0.018;
export const BASE_FREQUENCY = 1400;
export const MAX_OCTAVES = 2.2;
export const FIFTH = 1.5;
export const SINE_PEAK = 0.09;
export const SQUARE_PEAK = 0.045;
export const MIN_PEAK_SHARE = 0.3;
export const SQUARE_SHARE = 0.25;
export const MAX_WINDOW = 10;

const MIN_GAP = 0.0005;

/**
 * Makes the code's chirps: packets arrive at random (exponential gaps) at the music's one rate, each of a few short
 * chirps on one or two tones, panned across the stereo field. The generator holds no audio objects: `random` decides
 * everything, so a seed fixes the whole sequence.
 */
export const createCodeChirpGenerator = (random: () => number) => {
    let nextPacket: number | null = null;

    const packetAt = (time: number): CodePacket => {
        const count = MIN_CHIRPS + Math.floor(random() * COUNT_SPREAD);
        const step = MIN_STEP + random() * (MAX_STEP - MIN_STEP);
        const base = BASE_FREQUENCY * 2 ** (random() * MAX_OCTAVES);
        const square = random() < SQUARE_SHARE;
        const pan = (random() * 2 - 1) * MUSIC_SPREAD;
        const peak = (MIN_PEAK_SHARE + random() * (1 - MIN_PEAK_SHARE)) * (square ? SQUARE_PEAK : SINE_PEAK);
        const chirps: CodeChirp[] = [];

        for (let index = 0; index < count; index += 1) {
            chirps.push({
                time: time + index * step,
                frequency: random() < 0.5 ? base : base * FIFTH,
                decay: MIN_CHIRP_DECAY + random() * (MAX_CHIRP_DECAY - MIN_CHIRP_DECAY),
            });
        }

        return { time, square, peak, pan, chirps };
    };

    return {
        /** The packets starting in [from, to), in order: the part of the stream not yet covered by an earlier call. */
        packetsBetween(from: number, to: number): CodePacket[] {
            if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from) {
                return [];
            }

            const end = Math.min(to, from + MAX_WINDOW);
            const packets: CodePacket[] = [];
            let time = Math.max(nextPacket ?? from, from);

            while (time < end) {
                packets.push(packetAt(time));
                time += Math.max(MIN_GAP, -Math.log(1 - random()) / PACKETS_PER_SECOND);
            }

            nextPacket = time;

            return packets;
        },
    };
};
