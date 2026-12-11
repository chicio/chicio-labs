import { MAX_INTENSITY, MIN_INTENSITY } from "./rain-intensity";

/** One piece of the room from the film, played for a while and crossfaded into the next. */
export interface RoomSlice {
    /** When the slice starts, on the clock the caller passes in (seconds). */
    time: number;
    /** Where in the room file it starts reading (seconds). */
    offset: number;
    /** Seconds it plays, fades included, on the clock (not on the file). */
    length: number;
    /** Playback rate, close to 1. */
    rate: number;
}

export const MIN_SLICE_LENGTH = 6;
export const MAX_SLICE_LENGTH = 10;
export const MAX_RATE_DRIFT = 0.02;
export const CROSSFADE_SECONDS = 1.5;
export const MAX_WINDOW = 10;
export const FILE_MARGIN = 0.1;
export const FADE_POINTS = 64;

/** How long a room file has to be to be sliced at all: shorter, and a slice would not outlast its crossfades. */
export const MIN_ROOM_SECONDS = MAX_SLICE_LENGTH + FILE_MARGIN + MAX_RATE_DRIFT * MAX_SLICE_LENGTH;

/** The room's low-pass cutoff, in Hz: busier rain is brighter. */
export const roomTone = (intensity: number): number => 5000 + 11000 * intensity;

/** The room's level: busier rain is louder. */
export const roomLevel = (intensity: number): number => 0.85 + 0.45 * intensity;

export const MIN_ROOM_TONE = roomTone(MIN_INTENSITY);
export const MAX_ROOM_TONE = roomTone(MAX_INTENSITY);
export const MIN_ROOM_LEVEL = roomLevel(MIN_INTENSITY);
export const MAX_ROOM_LEVEL = roomLevel(MAX_INTENSITY);

/**
 * The two halves of an equal-power crossfade, sampled along the fade: sine rising, the same sine falling. Their squares
 * add up to 1 at every point, so the room's loudness does not dip where two slices overlap.
 */
export const crossfadeCurves = (points: number = FADE_POINTS): { rising: Float32Array; falling: Float32Array } => {
    const rising = new Float32Array(points);
    const falling = new Float32Array(points);

    for (let index = 0; index < points; index += 1) {
        const position = index / (points - 1);

        rising[index] = Math.sin((Math.PI / 2) * position);
        falling[index] = Math.sin((Math.PI / 2) * (1 - position));
    }

    return { rising, falling };
};

/**
 * Cuts the room from the film into endless overlapping slices: each 6 to 10 seconds long, from a random place in the
 * file, at a rate within 2% of 1, and the next one starting a crossfade before the last ends, so the room never stops
 * and never repeats the same way. It holds no audio objects: `random` decides everything, so a seed fixes the sequence.
 */
export const createRoomSlicer = (random: () => number) => {
    let nextSlice: number | null = null;

    return {
        /**
         * The slices starting in [from, to), in order, from a room file `duration` seconds long. A file too short to
         * slice gives none.
         */
        slicesBetween(duration: number, from: number, to: number): RoomSlice[] {
            if (
                !Number.isFinite(duration) ||
                duration < MIN_ROOM_SECONDS ||
                !Number.isFinite(from) ||
                !Number.isFinite(to) ||
                to <= from
            ) {
                return [];
            }

            const end = Math.min(to, from + MAX_WINDOW);
            const slices: RoomSlice[] = [];
            let time = Math.max(nextSlice ?? from, from);

            while (time < end) {
                const length = MIN_SLICE_LENGTH + random() * (MAX_SLICE_LENGTH - MIN_SLICE_LENGTH);
                const rate = 1 + (random() * 2 - 1) * MAX_RATE_DRIFT;
                const offset = random() * (duration - length * rate - FILE_MARGIN);

                slices.push({ time, offset, length, rate });
                time += length - CROSSFADE_SECONDS;
            }

            nextSlice = time;

            return slices;
        },
    };
};
