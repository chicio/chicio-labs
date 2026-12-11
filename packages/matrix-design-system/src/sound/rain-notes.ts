import type { RainSoundInput } from "../state/rain-sound/rain-sound-falling";

export interface RainNote {
    /** When the note starts, on the clock the caller passes in (seconds). */
    time: number;
    /** Hz. */
    frequency: number;
    /** 0..1, before the master gain. */
    gain: number;
    /** -1 (left) .. 1 (right). */
    pan: number;
    /** Seconds. */
    duration: number;
}

export const MIN_STEP_RATE = 1;
export const MAX_STEP_RATE = 60;
export const MIN_COLUMNS = 1;
export const MAX_COLUMNS = 500;
export const MAX_NOTES_PER_SECOND = 6;
export const NOTE_DURATION = 1.3;
export const MAX_WINDOW = 10;
export const BASE_GAIN = 0.22;
export const DEPTH_DIM = 0.3;

const DEFAULT_STEP_RATE = 10;
const DEFAULT_DENSITY = 0.95;
const DEFAULT_COLUMNS = 40;
const CHANCE_PER_UNIT_OF_SPARSITY = 4;
const PENTATONIC = [0, 2, 4, 7, 9] as const;
const BASE_FREQUENCY = 261.63;
const COLUMNS_PER_DEGREE = 4;
const MIN_DEGREES = 5;
const MAX_DEGREES = 15;
const FULL_SPREAD_COLUMNS = 50;
const MIN_SPREAD = 0.2;
const CAP_TOLERANCE = 1e-9;
const ECHO_STEPS = 3;
const MIN_ECHO_DELAY = 0.1;
export const MAX_ECHO_DELAY = 1;

const degreeFrequency = (degree: number) => {
    const octave = Math.floor(degree / PENTATONIC.length);
    const semitones = octave * 12 + PENTATONIC[degree % PENTATONIC.length];

    return BASE_FREQUENCY * 2 ** (semitones / 12);
};

export const MIN_FREQUENCY = degreeFrequency(0);
export const MAX_FREQUENCY = degreeFrequency(MAX_DEGREES - 1);

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const finiteOr = (value: number, fallback: number) => (Number.isFinite(value) ? value : fallback);

export const sanitizeRainInput = (input: RainSoundInput): RainSoundInput => ({
    stepRate: clamp(finiteOr(input.stepRate, DEFAULT_STEP_RATE), MIN_STEP_RATE, MAX_STEP_RATE),
    density: clamp(finiteOr(input.density, DEFAULT_DENSITY), 0, 1),
    columns: clamp(Math.round(finiteOr(input.columns, DEFAULT_COLUMNS)), MIN_COLUMNS, MAX_COLUMNS),
});

/** Feedback of the echo: below 1, so every repeat is quieter than the one before and the echo always dies away. */
export const ECHO_FEEDBACK = 0.42;

/** Where the echo's loop rolls its highs off, in Hz, so the repeats get softer as well as quieter. */
export const ECHO_TONE_FREQUENCY = 2400;

/** How loud the echo is next to the notes heard dry. */
export const ECHO_WET_LEVEL = 0.55;

/**
 * How long the echo waits before each repeat: three Steps of the rain, so its speed sets the rhythm of the echoes,
 * kept within 0.1 to 1 second whatever the rate (a rate that is not a number, zero or negative included).
 */
export const echoDelaySeconds = (stepRate: number): number =>
    clamp(
        ECHO_STEPS / sanitizeRainInput({ stepRate, density: DEFAULT_DENSITY, columns: DEFAULT_COLUMNS }).stepRate,
        MIN_ECHO_DELAY,
        MAX_ECHO_DELAY,
    );

/** How many Columns fit across `width` pixels of rain drawn with Glyphs `glyphSize` pixels wide. */
export const rainColumns = (width: number, glyphSize: number): number =>
    glyphSize > 0 && Number.isFinite(width) && Number.isFinite(glyphSize)
        ? clamp(Math.floor(width / glyphSize), MIN_COLUMNS, MAX_COLUMNS)
        : MIN_COLUMNS;

const columnPosition = (column: number, columns: number) =>
    columns > 1 ? (2 * clamp(finiteOr(column, 0), 0, columns - 1)) / (columns - 1) - 1 : 0;

/**
 * Stereo pan of a Column: the further a Column is from the middle the further it pans, and more Columns spread wider.
 */
export const columnPan = (column: number, columns: number): number =>
    clamp(columnPosition(column, columns) * clamp(columns / FULL_SPREAD_COLUMNS, MIN_SPREAD, 1), -1, 1);

/** Pitch of a Column on a pentatonic scale: higher to the right, over a wider range when there are more Columns. */
export const columnFrequency = (column: number, columnCount: number): number => {
    const columns = clamp(finiteOr(columnCount, MIN_COLUMNS), MIN_COLUMNS, MAX_COLUMNS);
    const degrees = clamp(Math.round(columns / COLUMNS_PER_DEGREE), MIN_DEGREES, MAX_DEGREES);
    return degreeFrequency(clamp(Math.floor((finiteOr(column, 0) * degrees) / columns), 0, degrees - 1));
};

/**
 * Loudness of a note at a Depth (0 near, 1 far): a farther note is quieter, by the WebGPU renderer's default depthDim
 * (0.3), the share of brightness its farthest Glyphs lose.
 */
export const depthGain = (depth: number): number => BASE_GAIN * (1 - DEPTH_DIM * clamp(finiteOr(depth, 1), 0, 1));

/**
 * Turns the rain's speed, Density and Columns into a stream of notes, one Step at a time: each Step has a chance of
 * starting a note (a sparser rain starts fewer), at the rain's own tempo, never more than MAX_NOTES_PER_SECOND so the
 * fastest preset cannot flood the audio graph. The cap is counted in whole Steps between notes, never in float
 * seconds, so how long the clock has been running cannot tip it; when the rain's speed changes between two calls the
 * Steps counted since the last note are converted to the new speed, so the silence keeps its length. The generator
 * holds no audio objects: `random` decides everything, so a seed fixes the whole sequence.
 */
export const createRainNoteGenerator = (random: () => number) => {
    let nextStep: number | null = null;
    let stepsSinceNote = Number.POSITIVE_INFINITY;
    let lastStepRate: number | null = null;

    return {
        /** The notes starting in [from, to): the part of the rain not yet covered by an earlier call. */
        notesBetween(input: RainSoundInput, from: number, to: number): RainNote[] {
            if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from) {
                return [];
            }

            const { stepRate, density, columns } = sanitizeRainInput(input);
            const chance = clamp((1 - density) * CHANCE_PER_UNIT_OF_SPARSITY, 0, 1);
            const end = Math.min(to, from + MAX_WINDOW);
            const notes: RainNote[] = [];
            const minStepsBetweenNotes = Math.max(1, Math.ceil(stepRate / MAX_NOTES_PER_SECOND - CAP_TOLERANCE));
            let step = Math.max(nextStep ?? from, from);

            if (lastStepRate !== null && lastStepRate !== stepRate) {
                stepsSinceNote = Math.floor((stepsSinceNote * stepRate) / lastStepRate);
            }

            lastStepRate = stepRate;

            if (nextStep !== null) {
                stepsSinceNote += Math.floor((step - nextStep) * stepRate);
            }

            while (step < end) {
                if (random() < chance && stepsSinceNote >= minStepsBetweenNotes) {
                    const column = Math.min(columns - 1, Math.floor(random() * columns));
                    const depth = random();

                    notes.push({
                        time: step,
                        frequency: columnFrequency(column, columns),
                        gain: depthGain(depth),
                        pan: columnPan(column, columns),
                        duration: NOTE_DURATION,
                    });
                    stepsSinceNote = 0;
                }

                stepsSinceNote += 1;
                step += 1 / stepRate;
            }

            nextStep = step;

            return notes;
        },
    };
};
