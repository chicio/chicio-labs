import type { AudioEngine } from "./audio-engine";
import type { RainDrop } from "./rain-drops";

const SILENT = 0.0001;
const FADE_IN_SECONDS = 1.5;
const FADE_OUT_TIME_CONSTANT = 0.15;
const GLIDE_TIME_CONSTANT = 0.3;
const RELEASE_AFTER_MS = 1200;
const DROP_ATTACK = 0.001;
const DROP_TAIL = 0.02;
const HISS_HIGHPASS = 500;
const RUMBLE_LOWPASS = 350;
const RUMBLE_LOOP_START = 1;
const RUMBLE_LOOP_END = 3.7;
const WOBBLE_FREQUENCY = 0.13;
const WOBBLE_DEPTH = 0.04;

const hissLowpass = (intensity: number) => 2500 + 5000 * intensity;
const hissGain = (intensity: number) => 0.12 + 0.33 * intensity;
const rumbleGain = (intensity: number) => 0.15 + 0.35 * intensity;

export interface RainSoundChain {
    /** Plays one drop: a burst of noise through a band, panned, into the bed's output. */
    play: (drop: RainDrop) => void;
    /** Glides the bed to how hard it rains now (0.2..1), without a click, a gap or a restart. */
    setIntensity: (intensity: number) => void;
    /** Fades everything out, then stops and disconnects every node so nothing keeps playing. */
    stop: () => void;
}

/**
 * What the Rain Sound is made of, on the shared engine: a bed (a looping hiss and a looping rumble, both pink noise,
 * with a slow wobble on the hiss) and the drops, which go through the bed's output gain, so one fade takes both away.
 */
export const createRainSoundChain = (engine: AudioEngine, noise: AudioBuffer, intensity: number): RainSoundChain => {
    const { context } = engine;
    const now = context.currentTime;
    const out = context.createGain();
    const drops = context.createGain();
    const hiss = context.createBufferSource();
    const hissHigh = context.createBiquadFilter();
    const hissLow = context.createBiquadFilter();
    const hissLevel = context.createGain();
    const rumble = context.createBufferSource();
    const rumbleLow = context.createBiquadFilter();
    const rumbleLevel = context.createGain();
    const wobble = context.createOscillator();
    const wobbleDepth = context.createGain();
    const nodes = [out, drops, hiss, hissHigh, hissLow, hissLevel, rumble, rumbleLow, rumbleLevel, wobble, wobbleDepth];

    out.gain.setValueAtTime(SILENT, now);
    out.gain.linearRampToValueAtTime(1, now + FADE_IN_SECONDS);
    out.connect(engine.output);
    drops.connect(out);

    hiss.buffer = noise;
    hiss.loop = true;
    hissHigh.type = "highpass";
    hissHigh.frequency.value = HISS_HIGHPASS;
    hissLow.type = "lowpass";
    hissLow.frequency.value = hissLowpass(intensity);
    hissLevel.gain.value = hissGain(intensity);
    hiss.connect(hissHigh);
    hissHigh.connect(hissLow);
    hissLow.connect(hissLevel);
    hissLevel.connect(out);

    rumble.buffer = noise;
    rumble.loop = true;
    rumble.loopStart = RUMBLE_LOOP_START;
    rumble.loopEnd = RUMBLE_LOOP_END;
    rumbleLow.type = "lowpass";
    rumbleLow.frequency.value = RUMBLE_LOWPASS;
    rumbleLevel.gain.value = rumbleGain(intensity);
    rumble.connect(rumbleLow);
    rumbleLow.connect(rumbleLevel);
    rumbleLevel.connect(out);

    wobble.frequency.value = WOBBLE_FREQUENCY;
    wobbleDepth.gain.value = WOBBLE_DEPTH;
    wobble.connect(wobbleDepth);
    wobbleDepth.connect(hissLevel.gain);

    hiss.start(now);
    rumble.start(now, RUMBLE_LOOP_START);
    wobble.start(now);

    const play = (drop: RainDrop) => {
        const source = context.createBufferSource();
        const band = context.createBiquadFilter();
        const gain = context.createGain();
        const panner = context.createStereoPanner();

        source.buffer = noise;
        band.type = "bandpass";
        band.frequency.value = drop.frequency;
        band.Q.value = drop.q;
        panner.pan.value = drop.pan;
        gain.gain.setValueAtTime(SILENT, drop.time);
        gain.gain.linearRampToValueAtTime(drop.peak, drop.time + DROP_ATTACK);
        gain.gain.exponentialRampToValueAtTime(SILENT, drop.time + drop.decay);
        source.connect(band);
        band.connect(gain);
        gain.connect(panner);
        panner.connect(drops);
        source.onended = () => {
            panner.disconnect();
        };
        source.start(drop.time, drop.offset, drop.decay + DROP_TAIL);
    };

    const setIntensity = (value: number) => {
        const at = context.currentTime;

        hissLow.frequency.setTargetAtTime(hissLowpass(value), at, GLIDE_TIME_CONSTANT);
        hissLevel.gain.setTargetAtTime(hissGain(value), at, GLIDE_TIME_CONSTANT);
        rumbleLevel.gain.setTargetAtTime(rumbleGain(value), at, GLIDE_TIME_CONSTANT);
    };

    const stop = () => {
        try {
            const at = context.currentTime;

            out.gain.cancelScheduledValues(at);
            out.gain.setValueAtTime(out.gain.value, at);
            out.gain.setTargetAtTime(0, at, FADE_OUT_TIME_CONSTANT);
        } catch {
            // nothing to fade
        }

        setTimeout(() => {
            [hiss, rumble, wobble].forEach((source) => {
                try {
                    source.stop();
                } catch {
                    // already stopped
                }
            });
            nodes.forEach((node) => node.disconnect());
        }, RELEASE_AFTER_MS);
    };

    return { play, setIntensity, stop };
};
