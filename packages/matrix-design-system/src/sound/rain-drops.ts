import type { RainSoundInput } from "../state/rain-sound/rain-sound-falling";

/** One drop of the Rain Sound: a short burst of noise through a band, on one side of the stereo field. */
export interface RainDrop {
    /** When the drop starts, on the clock the caller passes in (seconds). */
    time: number;
    /** Where in the noise buffer the burst starts (seconds). */
    offset: number;
    /** Centre of the band the burst goes through, in Hz. */
    frequency: number;
    /** Sharpness of that band. */
    q: number;
    /** 0..1, before the bed's output gain and the master gain. */
    peak: number;
    /** Seconds the burst takes to die away. */
    decay: number;
    /** -1 (left) .. 1 (right). */
    pan: number;
}

export const MIN_STEP_RATE = 1;
export const MAX_STEP_RATE = 60;
export const MIN_COLUMNS = 1;
export const MAX_COLUMNS = 500;
export const MAX_WINDOW = 10;
export const MIN_INTENSITY = 0.2;
export const MAX_INTENSITY = 1;
export const MIN_DROPS_PER_SECOND = 12 + 70 * MIN_INTENSITY;
export const MAX_DROPS_PER_SECOND = 12 + 70 * MAX_INTENSITY;
export const MIN_DROP_FREQUENCY = 1200;
export const MAX_DROP_FREQUENCY = 6000;
export const MIN_DROP_Q = 1.5;
export const MAX_DROP_Q = 5.5;
export const MIN_DROP_DECAY = 0.012;
export const MAX_DROP_DECAY = 0.052;
export const NOISE_SECONDS = 4;
export const MAX_DROP_OFFSET = 3.5;
export const MAX_SPREAD = 0.9;

const DEFAULT_STEP_RATE = 10;
const DEFAULT_DENSITY = 0.95;
const DEFAULT_COLUMNS = 40;
const STEPS_PER_FULL_RAIN = 5;
const FULL_SPREAD_COLUMNS = 50;
const MIN_SPREAD_SHARE = 0.2;
const MIN_PEAK_SHARE = 0.25;
const BASE_PEAK = 0.35;
const PEAK_PER_INTENSITY = 0.25;
const MIN_GAP = 0.0005;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const finiteOr = (value: number, fallback: number) => (Number.isFinite(value) ? value : fallback);

export const sanitizeRainInput = (input: RainSoundInput): RainSoundInput => ({
    stepRate: clamp(finiteOr(input.stepRate, DEFAULT_STEP_RATE), MIN_STEP_RATE, MAX_STEP_RATE),
    density: clamp(finiteOr(input.density, DEFAULT_DENSITY), 0, 1),
    columns: clamp(Math.round(finiteOr(input.columns, DEFAULT_COLUMNS)), MIN_COLUMNS, MAX_COLUMNS),
});

/**
 * How hard it rains, 0.2 (a light shower) to 1 (a downpour): faster Steps and a less sparse rain (a lower Density) rain
 * harder. Always in range, whatever the settings (a rate that is not a number, zero or negative included).
 */
export const rainIntensity = (input: RainSoundInput): number => {
    const { stepRate, density } = sanitizeRainInput(input);

    return clamp(
        MIN_INTENSITY + (0.8 * ((1 - density) * stepRate)) / STEPS_PER_FULL_RAIN,
        MIN_INTENSITY,
        MAX_INTENSITY,
    );
};

/** How many drops a second fall at an intensity. */
export const dropsPerSecond = (intensity: number): number => 12 + 70 * intensity;

/** How many Columns fit across `width` pixels of rain drawn with Glyphs `glyphSize` pixels wide. */
export const rainColumns = (width: number, glyphSize: number): number =>
    glyphSize > 0 && Number.isFinite(width) && Number.isFinite(glyphSize)
        ? clamp(Math.floor(width / glyphSize), MIN_COLUMNS, MAX_COLUMNS)
        : MIN_COLUMNS;

/** How far to either side the drops land: more Columns spread the rain wider, never past 0.9. */
export const rainSpread = (columns: number): number =>
    MAX_SPREAD * clamp(finiteOr(columns, DEFAULT_COLUMNS) / FULL_SPREAD_COLUMNS, MIN_SPREAD_SHARE, 1);

/**
 * Turns the rain's speed, Density and Columns into a stream of drops: they arrive at random (exponential gaps) at a rate
 * set by how hard it rains, each with its own band, loudness, length and side. The generator holds no audio objects:
 * `random` decides everything, so a seed fixes the whole sequence.
 */
export const createRainDropGenerator = (random: () => number) => {
    let nextDrop: number | null = null;

    return {
        /** The drops starting in [from, to), in order: the part of the rain not yet covered by an earlier call. */
        dropsBetween(input: RainSoundInput, from: number, to: number): RainDrop[] {
            if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from) {
                return [];
            }

            const sanitized = sanitizeRainInput(input);
            const intensity = rainIntensity(sanitized);
            const rate = dropsPerSecond(intensity);
            const spread = rainSpread(sanitized.columns);
            const end = Math.min(to, from + MAX_WINDOW);
            const drops: RainDrop[] = [];
            let time = Math.max(nextDrop ?? from, from);

            while (time < end) {
                drops.push({
                    time,
                    offset: random() * MAX_DROP_OFFSET,
                    frequency: MIN_DROP_FREQUENCY + random() * (MAX_DROP_FREQUENCY - MIN_DROP_FREQUENCY),
                    q: MIN_DROP_Q + random() * (MAX_DROP_Q - MIN_DROP_Q),
                    peak:
                        (MIN_PEAK_SHARE + random() * (1 - MIN_PEAK_SHARE)) *
                        (BASE_PEAK + PEAK_PER_INTENSITY * intensity),
                    decay: MIN_DROP_DECAY + random() * (MAX_DROP_DECAY - MIN_DROP_DECAY),
                    pan: (random() * 2 - 1) * spread,
                });
                time += Math.max(MIN_GAP, -Math.log(1 - random()) / rate);
            }

            nextDrop = time;

            return drops;
        },
    };
};

/**
 * Fills `data` with pink noise (the Paul Kellet filter over white noise), the kind of hiss rain makes, kept within
 * -1..1.
 */
export const fillPinkNoise = (data: Float32Array, random: () => number): void => {
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;

    for (let i = 0; i < data.length; i += 1) {
        const white = random() * 2 - 1;

        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.969 * b2 + white * 0.153852;
        b3 = 0.8665 * b3 + white * 0.3104856;
        b4 = 0.55 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.016898;
        data[i] = clamp((b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11, -1, 1);
        b6 = white * 0.115926;
    }
};
