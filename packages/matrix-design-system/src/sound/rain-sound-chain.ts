import type { AudioEngine } from "./audio-engine";
import { ECHO_FEEDBACK, ECHO_TONE_FREQUENCY, ECHO_WET_LEVEL, MAX_ECHO_DELAY } from "./rain-notes";
import type { RainNote } from "./rain-notes";

const ATTACK = 0.008;
const DECAY_TIME_CONSTANT = 0.25;
const SHIMMER_LEVEL = 0.35;
const SILENT = 0.0001;
const DELAY_GLIDE_TIME_CONSTANT = 0.08;
const FADE_OUT_TIME_CONSTANT = 0.05;
const RELEASE_AFTER_MS = 1000;

export interface RainSoundChain {
    /** Plays one note: a soft bell, panned, into the chain. */
    play: (note: RainNote) => void;
    /** Glides the echo to a new delay, in seconds, without a click or a restart. */
    setEchoDelay: (seconds: number) => void;
    /** Fades the notes and their echo out together, then disconnects every node so the echo can never keep ringing. */
    stop: () => void;
}

/**
 * What the Rain Sound is made of, on the shared engine: notes go to the `voices` bus, which is heard dry and also
 * through an echo (a feedback delay with a lowpass in its loop). Both reach the page through one `out` gain, so a fade
 * on it takes the dry notes and the echo's tail away together.
 */
export const createRainSoundChain = (engine: AudioEngine, echoDelay: number): RainSoundChain => {
    const { context } = engine;
    const voices = context.createGain();
    const out = context.createGain();
    const delay = context.createDelay(MAX_ECHO_DELAY);
    const tone = context.createBiquadFilter();
    const feedback = context.createGain();
    const wet = context.createGain();

    delay.delayTime.value = echoDelay;
    tone.type = "lowpass";
    tone.frequency.value = ECHO_TONE_FREQUENCY;
    feedback.gain.value = ECHO_FEEDBACK;
    wet.gain.value = ECHO_WET_LEVEL;
    voices.connect(out);
    voices.connect(delay);
    delay.connect(tone);
    tone.connect(feedback);
    feedback.connect(delay);
    tone.connect(wet);
    wet.connect(out);
    out.connect(engine.output);

    const play = (note: RainNote) => {
        const body = context.createOscillator();
        const shimmer = context.createOscillator();
        const shimmerGain = context.createGain();
        const gain = context.createGain();
        const panner = context.createStereoPanner();
        const end = note.time + note.duration;

        body.type = "triangle";
        body.frequency.setValueAtTime(note.frequency, note.time);
        shimmer.type = "sine";
        shimmer.frequency.setValueAtTime(note.frequency * 2, note.time);
        shimmerGain.gain.value = SHIMMER_LEVEL;
        panner.pan.value = note.pan;
        gain.gain.setValueAtTime(SILENT, note.time);
        gain.gain.linearRampToValueAtTime(note.gain, note.time + ATTACK);
        gain.gain.setTargetAtTime(SILENT, note.time + ATTACK, DECAY_TIME_CONSTANT);
        body.connect(gain);
        shimmer.connect(shimmerGain);
        shimmerGain.connect(gain);
        gain.connect(panner);
        panner.connect(voices);
        body.onended = () => {
            panner.disconnect();
        };
        body.start(note.time);
        shimmer.start(note.time);
        body.stop(end);
        shimmer.stop(end);
    };

    const setEchoDelay = (seconds: number) => {
        delay.delayTime.setTargetAtTime(seconds, context.currentTime, DELAY_GLIDE_TIME_CONSTANT);
    };

    const stop = () => {
        try {
            out.gain.setTargetAtTime(0, context.currentTime, FADE_OUT_TIME_CONSTANT);
            feedback.gain.setTargetAtTime(0, context.currentTime, FADE_OUT_TIME_CONSTANT);
        } catch {
            // nothing to fade
        }

        setTimeout(() => {
            [feedback, delay, tone, wet, voices, out].forEach((node) => node.disconnect());
        }, RELEASE_AFTER_MS);
    };

    return { play, setEchoDelay, stop };
};
