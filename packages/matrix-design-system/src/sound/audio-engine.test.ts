import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { FakeAudioContext } from "../test-utils/fake-audio-context";
import { stubUserActivation } from "../test-utils/user-activation";
import { getAudioEngine, getEarlyAudioEngine, resetAudioEngine } from "./audio-engine";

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

    describe("before the visitor's first gesture", () => {
        let userActivation: ReturnType<typeof stubUserActivation>;

        beforeEach(() => {
            userActivation = stubUserActivation(false);
        });

        afterEach(() => {
            userActivation.restore();
        });

        it("gives nothing and creates no audio context", () => {
            expect(getAudioEngine()).toBeNull();
            expect(getAudioEngine()).toBeNull();

            expect(FakeAudioContext.instances).toHaveLength(0);
        });

        it("creates the engine, once, as soon as the page has had an activation", () => {
            expect(getAudioEngine()).toBeNull();

            userActivation.activate();
            const first = getAudioEngine();
            const second = getAudioEngine();

            expect(first).not.toBeNull();
            expect(second).toBe(first);
            expect(FakeAudioContext.instances).toHaveLength(1);
        });

        it.each(["suspended", "interrupted"] as const)("resumes a context created %s, in the same call", (state) => {
            FakeAudioContext.initialState = state;
            userActivation.activate();

            const context = getAudioEngine()?.context as unknown as FakeAudioContext;

            expect(context.resume).toHaveBeenCalledTimes(1);
            expect(context.state).toBe("running");
        });

        it("leaves a context that is already running alone", () => {
            userActivation.activate();

            const context = getAudioEngine()?.context as unknown as FakeAudioContext;

            expect(context.resume).not.toHaveBeenCalled();
        });

        it("does not throw when the browser refuses to resume it", () => {
            FakeAudioContext.initialState = "suspended";
            FakeAudioContext.resumeSucceeds = false;
            userActivation.activate();

            expect(() => getAudioEngine()).not.toThrow();
            expect(FakeAudioContext.instances).toHaveLength(1);
        });

        it("does not throw when resume itself throws", () => {
            FakeAudioContext.initialState = "suspended";
            userActivation.activate();
            vi.stubGlobal(
                "AudioContext",
                class extends FakeAudioContext {
                    resume = vi.fn(() => {
                        throw new Error("boom");
                    });
                },
            );

            expect(getAudioEngine()).not.toBeNull();
        });
    });

    describe("getEarlyAudioEngine", () => {
        let userActivation: ReturnType<typeof stubUserActivation>;

        beforeEach(() => {
            userActivation = stubUserActivation(false);
        });

        afterEach(() => {
            userActivation.restore();
        });

        it("creates the one context before the visitor's first gesture, and keeps it", () => {
            const first = getEarlyAudioEngine();
            const second = getEarlyAudioEngine();

            expect(first).not.toBeNull();
            expect(second).toBe(first);
            expect(FakeAudioContext.instances).toHaveLength(1);
            expect(first?.output.gain.value).toBe(0.8);
        });

        it.each(["suspended", "interrupted"] as const)(
            "resumes a context created %s, and gives it whatever it is",
            (state) => {
                FakeAudioContext.initialState = state;
                FakeAudioContext.resumeSucceeds = false;

                const context = getEarlyAudioEngine()?.context as unknown as FakeAudioContext;

                expect(context.resume).toHaveBeenCalledTimes(1);
                expect(context.state).toBe(state);
            },
        );

        it("leaves a context that already runs alone", () => {
            const context = getEarlyAudioEngine()?.context as unknown as FakeAudioContext;

            expect(context.resume).not.toHaveBeenCalled();
            expect(context.state).toBe("running");
        });

        it("resumes a suspended context even in a browser without navigator.userActivation", () => {
            userActivation.restore();
            FakeAudioContext.initialState = "suspended";

            const context = getEarlyAudioEngine()?.context as unknown as FakeAudioContext;

            expect(context.resume).toHaveBeenCalledTimes(1);
            expect(context.state).toBe("running");
        });

        it("is resumed by the visitor's first gesture, like any engine", async () => {
            FakeAudioContext.initialState = "suspended";
            FakeAudioContext.resumeSucceeds = false;
            const context = getEarlyAudioEngine()?.context as unknown as FakeAudioContext;
            FakeAudioContext.resumeSucceeds = true;

            userActivation.activate();
            window.dispatchEvent(new Event("click"));
            await Promise.resolve();

            expect(context.state).toBe("running");
        });

        it("is the same engine getAudioEngine gives once the page has had its gesture, and not before", () => {
            const early = getEarlyAudioEngine();

            expect(getAudioEngine()).toBeNull();
            expect(FakeAudioContext.instances).toHaveLength(1);

            userActivation.activate();

            expect(getAudioEngine()).toBe(early);
            expect(FakeAudioContext.instances).toHaveLength(1);
        });

        it("is null on the server, without Web Audio, when the context cannot be made and once it is closed", () => {
            const engine = getEarlyAudioEngine();
            (engine?.context as unknown as FakeAudioContext).state = "closed";
            expect(getEarlyAudioEngine()).toBeNull();

            resetAudioEngine();
            FakeAudioContext.throwOnCreate = true;
            expect(getEarlyAudioEngine()).toBeNull();

            vi.stubGlobal("AudioContext", undefined);
            expect(getEarlyAudioEngine()).toBeNull();

            vi.stubGlobal("window", undefined);
            expect(getEarlyAudioEngine()).toBeNull();
        });
    });

    describe("in a browser without navigator.userActivation", () => {
        it("creates the engine on the first request, as before", () => {
            expect(getAudioEngine()).not.toBeNull();
            expect(FakeAudioContext.instances).toHaveLength(1);
        });

        it("creates it too when there is no navigator at all, and never throws", () => {
            vi.stubGlobal("navigator", undefined);

            expect(() => getAudioEngine()).not.toThrow();
            expect(FakeAudioContext.instances).toHaveLength(1);
        });

        it("does not resume a context it has just created", () => {
            FakeAudioContext.initialState = "suspended";

            const context = getAudioEngine()?.context as unknown as FakeAudioContext;

            expect(context.resume).not.toHaveBeenCalled();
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
});
