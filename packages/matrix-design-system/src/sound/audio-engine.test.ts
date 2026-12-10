import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { FakeAudioContext } from "../test-utils/fake-audio-context";
import { getAudioEngine, resetAudioEngine } from "./audio-engine";

describe("getAudioEngine", () => {
    beforeEach(() => {
        FakeAudioContext.reset();
        resetAudioEngine();
        vi.stubGlobal("AudioContext", FakeAudioContext);
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        vi.restoreAllMocks();
    });

    describe("creation", () => {
        it("creates nothing until a sound asks for the engine", () => {
            expect(FakeAudioContext.instances).toHaveLength(0);
        });

        it("creates one context and one master gain wired to the destination, and keeps them", () => {
            const first = getAudioEngine();
            const second = getAudioEngine();

            expect(FakeAudioContext.instances).toHaveLength(1);
            expect(second).toBe(first);
            expect(first?.output).toBe(FakeAudioContext.instances[0].gains[0]);
            expect(first?.output.connect).toHaveBeenCalledWith(FakeAudioContext.instances[0].destination);
            expect(first?.output.gain.value).toBe(0.8);
        });

        it("falls back to the prefixed constructor of older Safari", () => {
            vi.stubGlobal("AudioContext", undefined);
            vi.stubGlobal("webkitAudioContext", FakeAudioContext);

            expect(getAudioEngine()).not.toBeNull();
        });

        it("is null on the server, where there is no window", () => {
            vi.stubGlobal("window", undefined);

            expect(getAudioEngine()).toBeNull();
            expect(FakeAudioContext.instances).toHaveLength(0);
        });

        it("is null in a browser without Web Audio", () => {
            vi.stubGlobal("AudioContext", undefined);

            expect(getAudioEngine()).toBeNull();
        });

        it("is null, and never throws, when the context cannot be created", () => {
            FakeAudioContext.throwOnCreate = true;

            expect(getAudioEngine()).toBeNull();
        });

        it("is null once the context has been closed", () => {
            const engine = getAudioEngine();
            (engine?.context as unknown as FakeAudioContext).state = "closed";

            expect(getAudioEngine()).toBeNull();
        });
    });

    describe("the first gesture", () => {
        it.each(["pointerdown", "keydown"])("resumes a suspended context on %s", async (type) => {
            FakeAudioContext.initialState = "suspended";
            const context = getAudioEngine()?.context as unknown as FakeAudioContext;
            expect(context.resume).not.toHaveBeenCalled();

            window.dispatchEvent(new Event(type));
            await Promise.resolve();

            expect(context.resume).toHaveBeenCalledTimes(1);
            expect(context.state).toBe("running");
        });

        it("stops listening once the context is running", async () => {
            FakeAudioContext.initialState = "suspended";
            const context = getAudioEngine()?.context as unknown as FakeAudioContext;

            window.dispatchEvent(new Event("keydown"));
            await Promise.resolve();
            await Promise.resolve();
            window.dispatchEvent(new Event("pointerdown"));
            window.dispatchEvent(new Event("keydown"));

            expect(context.resume).toHaveBeenCalledTimes(1);
        });

        it("keeps listening while resume succeeds but the context is still not running", async () => {
            FakeAudioContext.initialState = "suspended";
            const context = getAudioEngine()?.context as unknown as FakeAudioContext;
            context.resume.mockImplementation(() => Promise.resolve());

            window.dispatchEvent(new Event("keydown"));
            await Promise.resolve();
            await Promise.resolve();
            window.dispatchEvent(new Event("keydown"));

            expect(context.resume).toHaveBeenCalledTimes(2);
        });

        it("keeps listening while the browser still refuses, and never throws", async () => {
            FakeAudioContext.initialState = "suspended";
            FakeAudioContext.resumeSucceeds = false;
            const context = getAudioEngine()?.context as unknown as FakeAudioContext;

            window.dispatchEvent(new Event("keydown"));
            await Promise.resolve();
            await Promise.resolve();
            window.dispatchEvent(new Event("keydown"));

            expect(context.resume).toHaveBeenCalledTimes(2);
        });

        it("does not throw when resume itself throws, and gives up listening", () => {
            FakeAudioContext.initialState = "suspended";
            const context = getAudioEngine()?.context as unknown as FakeAudioContext;
            context.resume.mockImplementation(() => {
                throw new Error("boom");
            });

            expect(() => window.dispatchEvent(new Event("keydown"))).not.toThrow();
            window.dispatchEvent(new Event("keydown"));

            expect(context.resume).toHaveBeenCalledTimes(1);
        });
    });
});
