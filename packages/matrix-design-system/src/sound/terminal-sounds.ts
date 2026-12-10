import { readSound } from "../state/sound/sound";
import { getAudioEngine } from "./audio-engine";

export type TerminalSound = "boot" | "key" | "enter";

interface Tone {
    type: OscillatorType;
    from: number;
    to: number;
    start: number;
    duration: number;
    peak: number;
}

const SILENT = 0.0001;
const ATTACK = 0.004;
const RELEASE_TAIL = 0.02;
const RESUME_GRACE_MS = 250;

const terminalTones: Record<TerminalSound, readonly Tone[]> = {
    boot: [
        { type: "square", from: 660, to: 660, start: 0, duration: 0.09, peak: 0.1 },
        { type: "square", from: 990, to: 990, start: 0.12, duration: 0.16, peak: 0.1 },
    ],
    key: [{ type: "square", from: 2200, to: 1400, start: 0, duration: 0.03, peak: 0.07 }],
    enter: [{ type: "triangle", from: 520, to: 180, start: 0, duration: 0.14, peak: 0.16 }],
};

const scheduleTone = (context: AudioContext, output: AudioNode, tone: Tone, at: number) => {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const begin = at + tone.start;
    const end = begin + tone.duration;

    oscillator.type = tone.type;
    oscillator.frequency.setValueAtTime(tone.from, begin);
    oscillator.frequency.exponentialRampToValueAtTime(tone.to, end);
    gain.gain.setValueAtTime(SILENT, begin);
    gain.gain.linearRampToValueAtTime(tone.peak, begin + ATTACK);
    gain.gain.exponentialRampToValueAtTime(SILENT, end);
    oscillator.connect(gain);
    gain.connect(output);
    oscillator.onended = () => {
        gain.disconnect();
    };
    oscillator.start(begin);
    oscillator.stop(end + RELEASE_TAIL);
};

const play = (sound: TerminalSound, context: AudioContext, output: AudioNode) => {
    try {
        terminalTones[sound].forEach((tone) => scheduleTone(context, output, tone, context.currentTime));
    } catch {
        // a context that cannot make sound stays silent
    }
};

/**
 * Plays one of the Terminal's synthesized sounds (no audio files) through the shared engine. Silent at the "off" Sound
 * Preference, in a browser without Web Audio, and while the context is still waiting for the visitor's first gesture
 * (a sound that could only be heard long after the keystroke is dropped, never queued). Never throws.
 */
export const playTerminalSound = (sound: TerminalSound): void => {
    if (readSound() === "off") {
        return;
    }

    const engine = getAudioEngine();

    if (engine === null) {
        return;
    }

    const { context, output } = engine;

    if (context.state === "running") {
        play(sound, context, output);

        return;
    }

    if (context.state !== "suspended") {
        return;
    }

    const requestedAt = Date.now();

    try {
        Promise.resolve(context.resume())
            .then(() => {
                if (context.state === "running" && Date.now() - requestedAt <= RESUME_GRACE_MS) {
                    play(sound, context, output);
                }
            })
            .catch(() => {});
    } catch {
        // resume() threw: stay silent
    }
};
