import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { FakeAudioContext } from "../test-utils/fake-audio-context";
import { getAudioEngine, isAudioRunning, resetAudioEngine, subscribeAudioRunning } from "./audio-engine";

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

    describe("user activation", () => {
        const activate = async (type: string) => {
            window.dispatchEvent(new Event(type));
            await Promise.resolve();
            await Promise.resolve();
        };

        it.each(["keydown", "click", "pointerup", "touchend"])("resumes a suspended context on %s", async (type) => {
            FakeAudioContext.initialState = "suspended";
            const context = getAudioEngine()?.context as unknown as FakeAudioContext;
            expect(context.resume).not.toHaveBeenCalled();

            await activate(type);

            expect(context.resume).toHaveBeenCalledTimes(1);
            expect(context.state).toBe("running");
        });

        it("resumes a context the browser interrupted", async () => {
            FakeAudioContext.initialState = "interrupted";
            const context = getAudioEngine()?.context as unknown as FakeAudioContext;

            await activate("click");

            expect(context.resume).toHaveBeenCalledTimes(1);
            expect(context.state).toBe("running");
        });

        it.each(["pointerdown", "pointermove", "touchstart", "mousedown"])(
            "does not treat %s as an activation, since WebKit does not",
            async (type) => {
                FakeAudioContext.initialState = "suspended";
                const context = getAudioEngine()?.context as unknown as FakeAudioContext;

                await activate(type);

                expect(context.resume).not.toHaveBeenCalled();
            },
        );

        it("leaves a running context alone", async () => {
            const context = getAudioEngine()?.context as unknown as FakeAudioContext;

            await activate("click");
            await activate("keydown");

            expect(context.resume).not.toHaveBeenCalled();
        });

        it("resumes it again on a later activation after the context stopped once more", async () => {
            FakeAudioContext.initialState = "suspended";
            const context = getAudioEngine()?.context as unknown as FakeAudioContext;
            await activate("keydown");
            expect(context.state).toBe("running");

            context.state = "interrupted";
            await activate("click");

            expect(context.resume).toHaveBeenCalledTimes(2);
            expect(context.state).toBe("running");
        });

        it("keeps listening while the browser still refuses, and never throws", async () => {
            FakeAudioContext.initialState = "suspended";
            FakeAudioContext.resumeSucceeds = false;
            const context = getAudioEngine()?.context as unknown as FakeAudioContext;

            await activate("keydown");
            await activate("keydown");

            expect(context.resume).toHaveBeenCalledTimes(2);
        });

        it("does not throw when resume itself throws, and tries again on the next activation", async () => {
            FakeAudioContext.initialState = "suspended";
            const context = getAudioEngine()?.context as unknown as FakeAudioContext;
            context.resume.mockImplementation(() => {
                throw new Error("boom");
            });

            expect(() => window.dispatchEvent(new Event("keydown"))).not.toThrow();
            await activate("keydown");

            expect(context.resume).toHaveBeenCalledTimes(2);
        });

        it("stops listening once the context is closed, and does not resume it", async () => {
            FakeAudioContext.initialState = "suspended";
            const context = getAudioEngine()?.context as unknown as FakeAudioContext;
            context.state = "closed";

            await activate("keydown");
            context.state = "suspended";
            await activate("keydown");

            expect(context.resume).not.toHaveBeenCalled();
        });
    });

    describe("whether it is running", () => {
        it("is not running before the engine exists", () => {
            expect(isAudioRunning()).toBe(false);
        });

        it("is running once a context that may run exists", () => {
            getAudioEngine();

            expect(isAudioRunning()).toBe(true);
        });

        it.each(["suspended", "interrupted"] as const)("is not running while the context is %s", (state) => {
            FakeAudioContext.initialState = state;
            getAudioEngine();

            expect(isAudioRunning()).toBe(false);
        });

        it("tells a subscriber when the engine is created", () => {
            const listener = vi.fn();
            const unsubscribe = subscribeAudioRunning(listener);

            getAudioEngine();
            getAudioEngine();

            expect(listener).toHaveBeenCalledTimes(1);

            unsubscribe();
        });

        it("tells a subscriber when the context changes state, and not after it unsubscribed", () => {
            FakeAudioContext.initialState = "suspended";
            const context = getAudioEngine()?.context as unknown as FakeAudioContext;
            const listener = vi.fn();
            const unsubscribe = subscribeAudioRunning(listener);

            context.changeState("running");
            expect(listener).toHaveBeenCalledTimes(1);
            expect(isAudioRunning()).toBe(true);

            context.changeState("interrupted");
            expect(listener).toHaveBeenCalledTimes(2);
            expect(isAudioRunning()).toBe(false);

            unsubscribe();
            context.changeState("running");
            expect(listener).toHaveBeenCalledTimes(2);
        });
    });
});
