import { vi } from "vitest";

export class FakeAudioParam {
    value = 0;
    setValueAtTime = vi.fn((value: number) => {
        this.value = value;
    });
    linearRampToValueAtTime = vi.fn();
    exponentialRampToValueAtTime = vi.fn();
    setTargetAtTime = vi.fn();
    cancelScheduledValues = vi.fn();
}

export class FakeAudioNode {
    connected: FakeAudioNode[] = [];
    connect = vi.fn((target: FakeAudioNode) => {
        this.connected.push(target);

        return target;
    });
    disconnect = vi.fn();
}

export class FakeOscillator extends FakeAudioNode {
    type = "sine";
    frequency = new FakeAudioParam();
    onended: (() => void) | null = null;
    start = vi.fn();
    stop = vi.fn();
}

export class FakeGain extends FakeAudioNode {
    gain = new FakeAudioParam();
}

export class FakeDelay extends FakeAudioNode {
    delayTime = new FakeAudioParam();
}

export class FakeBiquadFilter extends FakeAudioNode {
    type = "lowpass";
    frequency = new FakeAudioParam();
}

export class FakePanner extends FakeAudioNode {
    pan = new FakeAudioParam();
}

type FakeState = "running" | "suspended" | "interrupted" | "closed";

/**
 * A stand-in for the browser's AudioContext, for jsdom (which has none). It records every node a sound creates so a
 * test can assert what was scheduled, and its `state` follows `resume()` the way a browser's does once the visitor
 * has interacted. Install it with `vi.stubGlobal("AudioContext", FakeAudioContext)`.
 */
export class FakeAudioContext {
    static instances: FakeAudioContext[] = [];
    static initialState: FakeState = "running";
    static resumeSucceeds = true;
    static throwOnCreate = false;

    static reset() {
        FakeAudioContext.instances = [];
        FakeAudioContext.initialState = "running";
        FakeAudioContext.resumeSucceeds = true;
        FakeAudioContext.throwOnCreate = false;
    }

    state: FakeState = FakeAudioContext.initialState;
    currentTime = 0;
    destination = new FakeAudioNode();
    oscillators: FakeOscillator[] = [];
    gains: FakeGain[] = [];
    panners: FakePanner[] = [];
    delays: FakeDelay[] = [];
    filters: FakeBiquadFilter[] = [];
    private stateListeners: Array<() => void> = [];
    addEventListener = vi.fn((type: string, listener: () => void) => {
        if (type === "statechange") {
            this.stateListeners.push(listener);
        }
    });
    resume = vi.fn(() => {
        if (FakeAudioContext.resumeSucceeds) {
            this.changeState("running");

            return Promise.resolve();
        }

        return Promise.reject(new Error("not allowed"));
    });

    constructor() {
        if (FakeAudioContext.throwOnCreate) {
            throw new Error("no audio");
        }

        FakeAudioContext.instances.push(this);
    }

    /** Moves the context to `state` and fires `statechange`, the way a browser does. */
    changeState(state: FakeState) {
        this.state = state;
        this.stateListeners.forEach((listener) => listener());
    }

    createOscillator() {
        const oscillator = new FakeOscillator();
        this.oscillators.push(oscillator);

        return oscillator;
    }

    createGain() {
        const gain = new FakeGain();
        this.gains.push(gain);

        return gain;
    }

    createDelay() {
        const delay = new FakeDelay();
        this.delays.push(delay);

        return delay;
    }

    createBiquadFilter() {
        const filter = new FakeBiquadFilter();
        this.filters.push(filter);

        return filter;
    }

    createStereoPanner() {
        const panner = new FakePanner();
        this.panners.push(panner);

        return panner;
    }
}
