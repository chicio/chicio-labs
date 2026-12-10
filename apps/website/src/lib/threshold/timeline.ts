export type ThresholdDirection = "in" | "out";

export type ThresholdPhase = "rain" | "swirl" | "flash";

export interface ThresholdSpan {
    phase: ThresholdPhase;
    start: number;
    end: number;
}

export interface ThresholdSample {
    phase: ThresholdPhase;
    /** How far through the current phase, in the direction the Threshold plays, from 0 to 1. */
    progress: number;
    /** How wound up the swirl is, from 0 (the rain as it falls) to 1 (fully wound). */
    swirl: number;
    /** How much of the black ground covers the rain, from 0 (none) to 1 (all of it). */
    cover: number;
    /** How much the whole Threshold shows over the page: it comes in with the rain and leaves with it. */
    opacity: number;
    done: boolean;
}

export const crossfadeDuration = 200;

const inDurations: ReadonlyArray<readonly [ThresholdPhase, number]> = [
    ["rain", 700],
    ["swirl", 1000],
    ["flash", 300],
];

const spansOf = (durations: ReadonlyArray<readonly [ThresholdPhase, number]>): ThresholdSpan[] => {
    let start = 0;

    return durations.map(([phase, duration]) => {
        const span = { phase, start, end: start + duration };
        start += duration;
        return span;
    });
};

const inSpans = spansOf(inDurations);

const outSpans = spansOf([...inDurations].reverse());

export const thresholdDuration = inSpans[inSpans.length - 1].end;

export const thresholdSpans = (direction: ThresholdDirection): ThresholdSpan[] =>
    (direction === "in" ? inSpans : outSpans).map((span) => ({ ...span }));

const sampleIn = (elapsed: number): Omit<ThresholdSample, "done"> => {
    const span = inSpans.find(({ end }) => elapsed < end) ?? inSpans[inSpans.length - 1];
    const progress = Math.min(1, Math.max(0, (elapsed - span.start) / (span.end - span.start)));

    if (span.phase === "rain") {
        return { phase: span.phase, progress, swirl: 0, cover: 0, opacity: progress };
    }

    if (span.phase === "swirl") {
        return { phase: span.phase, progress, swirl: progress * progress, cover: 0, opacity: 1 };
    }

    return { phase: span.phase, progress, swirl: 1, cover: progress, opacity: 1 };
};

/**
 * What the Threshold shows `elapsedMs` after it started. Going out is going in played backwards: the
 * black ground first, then the swirl unwinding, then the rain falling clear of the page.
 */
export const sampleThreshold = (direction: ThresholdDirection, elapsedMs: number): ThresholdSample => {
    const elapsed = Math.min(thresholdDuration, Math.max(0, elapsedMs));
    const done = elapsed >= thresholdDuration;

    if (direction === "in") {
        return { ...sampleIn(elapsed), done };
    }

    const mirrored = sampleIn(thresholdDuration - elapsed);

    return { ...mirrored, progress: 1 - mirrored.progress, done };
};
