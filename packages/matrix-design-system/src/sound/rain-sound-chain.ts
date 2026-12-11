import type { AudioEngine } from "./audio-engine";
import type { RainPacket } from "./rain-chirps";
import { CROSSFADE_SECONDS, crossfadeCurves, roomLevel, roomTone } from "./rain-room";
import type { RoomSlice } from "./rain-room";

const SILENT = 0.0001;
const FADE_IN_SECONDS = 0.05;
/** The listening page's limiter (threshold -6 dB, knee 0, ratio 20) lifts all it carries by 3.42 dB of makeup gain. */
const OUTPUT_LEVEL = 10 ** (3.42 / 20);
const FADE_OUT_TIME_CONSTANT = 0.15;
const GLIDE_TIME_CONSTANT = 0.4;
const RELEASE_AFTER_MS = 1200;
const CHIRP_ATTACK = 0.001;
const CHIRP_TAIL = 0.01;
const SLICE_TAIL = 0.05;
const CHIRPS_HIGHPASS = 900;
const CHIRPS_LEVEL = 0.45;
const ECHO_DELAY = 0.11;
const ECHO_FEEDBACK = 0.25;
const ECHO_TONE = 5000;
const ECHO_WET = 0.3;

export interface RainSoundChain {
    /** Plays one packet of chirps, panned, into the chirps' bus. */
    playPacket: (packet: RainPacket) => void;
    /** Plays one slice of the room file, crossfaded in and out, through the room's tone and level. */
    playSlice: (room: AudioBuffer, slice: RoomSlice) => void;
    /** Plays the opening boom once at `time`, at unity gain, straight into the output gain. */
    playBoom: (boom: AudioBuffer, time: number) => void;
    /** Glides the room to how hard it rains now (0.2..1), without a click, a gap or a restart. */
    setIntensity: (intensity: number) => void;
    /** Fades everything out, then stops and disconnects every node so nothing keeps playing. */
    stop: () => void;
}

/**
 * What the Rain Sound is made of, on the shared engine: the room (slices of the film's room file through a lowpass and a
 * level that follow how hard it rains), the opening boom, and the code's chirps (through a highpass and an echo). All of
 * it goes through one output gain, so one fade takes it all away. Every node it makes is tracked and released.
 */
export const createRainSoundChain = (engine: AudioEngine, intensity: number): RainSoundChain => {
    const { context } = engine;
    const now = context.currentTime;
    const out = context.createGain();
    const tone = context.createBiquadFilter();
    const level = context.createGain();
    const chirps = context.createGain();
    const highpass = context.createBiquadFilter();
    const bus = context.createGain();
    const delay = context.createDelay(1);
    const feedback = context.createGain();
    const echoTone = context.createBiquadFilter();
    const wet = context.createGain();
    const fixed = [out, tone, level, chirps, highpass, bus, delay, feedback, echoTone, wet];
    const sources = new Set<AudioScheduledSourceNode>();
    const nodes = new Set<AudioNode>();
    const curves = crossfadeCurves();

    out.gain.setValueAtTime(SILENT, now);
    out.gain.linearRampToValueAtTime(OUTPUT_LEVEL, now + FADE_IN_SECONDS);
    out.connect(engine.output);

    tone.type = "lowpass";
    tone.frequency.value = roomTone(intensity);
    level.gain.value = roomLevel(intensity);
    tone.connect(level);
    level.connect(out);

    highpass.type = "highpass";
    highpass.frequency.value = CHIRPS_HIGHPASS;
    bus.gain.value = CHIRPS_LEVEL;
    delay.delayTime.value = ECHO_DELAY;
    feedback.gain.value = ECHO_FEEDBACK;
    echoTone.type = "lowpass";
    echoTone.frequency.value = ECHO_TONE;
    wet.gain.value = ECHO_WET;
    chirps.connect(highpass);
    highpass.connect(bus);
    highpass.connect(delay);
    delay.connect(echoTone);
    echoTone.connect(feedback);
    feedback.connect(delay);
    echoTone.connect(wet);
    wet.connect(bus);
    bus.connect(out);

    const track = <T extends AudioNode>(node: T): T => {
        nodes.add(node);

        return node;
    };

    const release = (source: AudioScheduledSourceNode, ...attached: AudioNode[]) => {
        sources.delete(source);
        [source, ...attached].forEach((node) => {
            node.disconnect();
            nodes.delete(node);
        });
    };

    const playPacket = (packet: RainPacket) => {
        const panner = track(context.createStereoPanner());
        let remaining = packet.chirps.length;

        panner.pan.value = packet.pan;
        panner.connect(chirps);

        packet.chirps.forEach((chirp) => {
            const oscillator = context.createOscillator();
            const gain = track(context.createGain());
            const end = chirp.time + chirp.decay;

            oscillator.type = packet.square ? "square" : "sine";
            oscillator.frequency.value = chirp.frequency;
            gain.gain.setValueAtTime(SILENT, chirp.time);
            gain.gain.linearRampToValueAtTime(packet.peak, chirp.time + CHIRP_ATTACK);
            gain.gain.exponentialRampToValueAtTime(SILENT, end);
            oscillator.connect(gain);
            gain.connect(panner);
            sources.add(oscillator);
            nodes.add(oscillator);
            oscillator.onended = () => {
                release(oscillator, gain);
                remaining -= 1;

                if (remaining === 0) {
                    panner.disconnect();
                    nodes.delete(panner);
                }
            };
            oscillator.start(chirp.time);
            oscillator.stop(end + CHIRP_TAIL);
        });
    };

    const playSlice = (room: AudioBuffer, slice: RoomSlice) => {
        const source = context.createBufferSource();
        const gain = track(context.createGain());

        source.buffer = room;
        source.playbackRate.value = slice.rate;
        gain.gain.setValueCurveAtTime(curves.rising, slice.time, CROSSFADE_SECONDS);
        gain.gain.setValueCurveAtTime(curves.falling, slice.time + slice.length - CROSSFADE_SECONDS, CROSSFADE_SECONDS);
        source.connect(gain);
        gain.connect(tone);
        sources.add(source);
        nodes.add(source);
        source.onended = () => release(source, gain);
        source.start(slice.time, slice.offset);
        source.stop(slice.time + slice.length + SLICE_TAIL);
    };

    const playBoom = (boom: AudioBuffer, time: number) => {
        const source = context.createBufferSource();

        source.buffer = boom;
        source.connect(out);
        sources.add(source);
        nodes.add(source);
        source.onended = () => release(source);
        source.start(time);
    };

    const setIntensity = (value: number) => {
        const at = context.currentTime;

        tone.frequency.setTargetAtTime(roomTone(value), at, GLIDE_TIME_CONSTANT);
        level.gain.setTargetAtTime(roomLevel(value), at, GLIDE_TIME_CONSTANT);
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
            sources.forEach((source) => {
                try {
                    source.stop();
                } catch {
                    // already stopped
                }
            });
            [...fixed, ...nodes].forEach((node) => node.disconnect());
            sources.clear();
            nodes.clear();
        }, RELEASE_AFTER_MS);
    };

    return { playPacket, playSlice, playBoom, setIntensity, stop };
};
