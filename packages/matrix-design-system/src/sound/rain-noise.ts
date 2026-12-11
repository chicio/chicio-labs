import { NOISE_SECONDS, fillPinkNoise } from "./rain-drops";
import { createSeededRandom } from "./seeded-random";

const buffers = new WeakMap<AudioContext, AudioBuffer>();

/**
 * The pink noise every sound of the rain is cut from: a stereo buffer made once per audio context, so a page that
 * starts and stops the Rain Sound again and again generates it only once.
 */
export const getRainNoise = (context: AudioContext, seed: number): AudioBuffer => {
    const existing = buffers.get(context);

    if (existing !== undefined) {
        return existing;
    }

    const buffer = context.createBuffer(2, Math.round(context.sampleRate * NOISE_SECONDS), context.sampleRate);

    for (let channel = 0; channel < buffer.numberOfChannels; channel += 1) {
        fillPinkNoise(buffer.getChannelData(channel), createSeededRandom(seed + channel));
    }

    buffers.set(context, buffer);

    return buffer;
};
