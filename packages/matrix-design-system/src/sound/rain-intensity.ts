import type { RainSoundInput } from "../state/rain-sound/rain-sound-falling";

export const MIN_STEP_RATE = 1;
export const MAX_STEP_RATE = 60;
export const MIN_COLUMNS = 1;
export const MAX_COLUMNS = 500;
export const MIN_INTENSITY = 0.2;
export const MAX_INTENSITY = 1;
export const MAX_SPREAD = 0.9;

const DEFAULT_STEP_RATE = 10;
const DEFAULT_DENSITY = 0.95;
const DEFAULT_COLUMNS = 40;
const STEPS_PER_FULL_RAIN = 5;
const FULL_SPREAD_COLUMNS = 50;
const MIN_SPREAD_SHARE = 0.2;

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

/** How many Columns fit across `width` pixels of rain drawn with Glyphs `glyphSize` pixels wide. */
export const rainColumns = (width: number, glyphSize: number): number =>
    glyphSize > 0 && Number.isFinite(width) && Number.isFinite(glyphSize)
        ? clamp(Math.floor(width / glyphSize), MIN_COLUMNS, MAX_COLUMNS)
        : MIN_COLUMNS;

/** How far to either side the chirps land: more Columns spread the rain wider, never past 0.9. */
export const rainSpread = (columns: number): number =>
    MAX_SPREAD * clamp(finiteOr(columns, DEFAULT_COLUMNS) / FULL_SPREAD_COLUMNS, MIN_SPREAD_SHARE, 1);
