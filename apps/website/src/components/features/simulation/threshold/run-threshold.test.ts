import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { runThreshold, thresholdAttribute } from "./run-threshold";

const playSwirlSound = vi.hoisted(() => vi.fn());

vi.mock("@/lib/threshold/play-swirl-sound", () => ({ playSwirlSound }));

interface FakeTransition {
    ready: Promise<void>;
    finished: Promise<void>;
    updateCallbackDone: Promise<void>;
}

const attributeValue = () => document.documentElement.getAttribute(thresholdAttribute);

const stubViewTransition = (outcome: { ready?: "resolve" | "reject"; finished?: "resolve" | "reject" } = {}) => {
    const seen: Array<string | null> = [];
    const start = vi.fn((update: () => void): FakeTransition => {
        seen.push(attributeValue());
        update();

        return {
            ready: outcome.ready === "reject" ? Promise.reject(new Error("skipped")) : Promise.resolve(),
            finished: outcome.finished === "reject" ? Promise.reject(new Error("update failed")) : Promise.resolve(),
            updateCallbackDone: Promise.resolve(),
        };
    });

    Object.defineProperty(document, "startViewTransition", { value: start, configurable: true });

    return { start, seen };
};

describe("runThreshold", () => {
    let stopSound: ReturnType<typeof vi.fn>;

    beforeEach(() => {
        stopSound = vi.fn();
        playSwirlSound.mockReset();
        playSwirlSound.mockReturnValue(stopSound);
    });

    afterEach(() => {
        Reflect.deleteProperty(document, "startViewTransition");
        document.documentElement.removeAttribute(thresholdAttribute);
    });

    describe("with View Transitions", () => {
        it("runs the update once, inside the transition", async () => {
            const { start } = stubViewTransition();
            const update = vi.fn();

            await runThreshold({ direction: "in", animated: true, update });

            expect(start).toHaveBeenCalledOnce();
            expect(update).toHaveBeenCalledOnce();
        });

        it.each([
            ["in", true, "in"],
            ["out", true, "out"],
            ["in", false, "crossfade"],
            ["out", false, "crossfade"],
        ] as const)(
            "marks <html> for a %s run, animated %s, as %s before the transition starts",
            async (direction, animated, value) => {
                const { seen } = stubViewTransition();

                await runThreshold({ direction, animated, update: vi.fn() });

                expect(seen).toEqual([value]);
            },
        );

        it("takes the mark off <html> once the transition has finished", async () => {
            stubViewTransition();

            await runThreshold({ direction: "in", animated: true, update: vi.fn() });

            expect(attributeValue()).toBeNull();
        });

        it("keeps the mark while the transition is running", async () => {
            let finish = () => {};
            const finished = new Promise<void>((resolve) => {
                finish = resolve;
            });
            Object.defineProperty(document, "startViewTransition", {
                value: (update: () => void) => {
                    update();
                    return { ready: Promise.resolve(), finished, updateCallbackDone: Promise.resolve() };
                },
                configurable: true,
            });

            const run = runThreshold({ direction: "out", animated: true, update: vi.fn() });
            await Promise.resolve();

            expect(attributeValue()).toBe("out");

            finish();
            await run;

            expect(attributeValue()).toBeNull();
        });

        it("takes the mark off, logs the failure and resolves when the update throws", async () => {
            const logged = vi.spyOn(console, "error").mockImplementation(() => {});
            stubViewTransition({ finished: "reject" });

            await expect(runThreshold({ direction: "in", animated: true, update: vi.fn() })).resolves.toBeUndefined();

            expect(attributeValue()).toBeNull();
            expect(logged).toHaveBeenCalledOnce();
            expect(logged.mock.calls[0][1]).toEqual(new Error("update failed"));
            logged.mockRestore();
        });

        it("never rejects, even when the browser cannot run View Transitions and the update throws", async () => {
            const logged = vi.spyOn(console, "error").mockImplementation(() => {});
            const update = vi.fn(() => {
                throw new Error("boom");
            });

            await expect(runThreshold({ direction: "out", animated: true, update })).resolves.toBeUndefined();

            expect(update).toHaveBeenCalledOnce();
            expect(logged).toHaveBeenCalledOnce();
            logged.mockRestore();
        });

        it("leaves no unhandled rejection behind when the update throws", async () => {
            const logged = vi.spyOn(console, "error").mockImplementation(() => {});
            const unhandled = vi.fn();
            const previous = process.listeners("unhandledRejection");
            process.removeAllListeners("unhandledRejection");
            process.on("unhandledRejection", unhandled);

            try {
                Object.defineProperty(document, "startViewTransition", {
                    value: () => ({
                        ready: Promise.resolve(),
                        finished: Promise.reject(new Error("update failed")),
                        updateCallbackDone: Promise.reject(new Error("update failed")),
                    }),
                    configurable: true,
                });

                await runThreshold({ direction: "in", animated: true, update: vi.fn() });
                await new Promise((resolve) => setTimeout(resolve, 0));

                expect(unhandled).not.toHaveBeenCalled();
            } finally {
                process.removeListener("unhandledRejection", unhandled);
                previous.forEach((listener) => process.on("unhandledRejection", listener));
                logged.mockRestore();
            }
        });

        describe("a browser that does not run the update", () => {
            const stubSilentTransition = () => {
                let callBrowserUpdate = () => {};
                let finish = () => {};
                const finished = new Promise<void>((resolve) => {
                    finish = resolve;
                });

                Object.defineProperty(document, "startViewTransition", {
                    value: (update: () => void) => {
                        callBrowserUpdate = update;
                        return { ready: Promise.resolve(), finished, updateCallbackDone: Promise.resolve() };
                    },
                    configurable: true,
                });

                return { callBrowserUpdate: () => callBrowserUpdate(), finish };
            };

            beforeEach(() => {
                vi.useFakeTimers();
            });

            afterEach(() => {
                vi.useRealTimers();
            });

            it("waits a second for the browser before it runs the update itself", async () => {
                const { finish } = stubSilentTransition();
                const update = vi.fn();

                const run = runThreshold({ direction: "in", animated: true, update });
                await vi.advanceTimersByTimeAsync(999);

                expect(update).not.toHaveBeenCalled();

                await vi.advanceTimersByTimeAsync(1);

                expect(update).toHaveBeenCalledOnce();

                finish();
                await run;
            });

            it("does not run the update a second time when the browser comes round to it late", async () => {
                const { callBrowserUpdate, finish } = stubSilentTransition();
                const update = vi.fn();

                const run = runThreshold({ direction: "in", animated: true, update });
                await vi.advanceTimersByTimeAsync(1000);
                callBrowserUpdate();
                finish();
                await run;

                expect(update).toHaveBeenCalledOnce();
            });

            it("never runs the update itself once the browser has run it", async () => {
                const { callBrowserUpdate, finish } = stubSilentTransition();
                const update = vi.fn();

                const run = runThreshold({ direction: "in", animated: true, update });
                await vi.advanceTimersByTimeAsync(10);
                callBrowserUpdate();

                expect(vi.getTimerCount()).toBe(0);

                await vi.advanceTimersByTimeAsync(5000);

                expect(update).toHaveBeenCalledOnce();

                finish();
                await run;
            });

            it("lets nothing run the update once the transition is over", async () => {
                const { finish } = stubSilentTransition();
                const update = vi.fn();

                const run = runThreshold({ direction: "in", animated: true, update });
                finish();
                await run;

                expect(vi.getTimerCount()).toBe(0);

                await vi.advanceTimersByTimeAsync(5000);

                expect(update).not.toHaveBeenCalled();
            });

            it("logs a failing update it ran itself, and the run still ends", async () => {
                const logged = vi.spyOn(console, "error").mockImplementation(() => {});
                const { finish } = stubSilentTransition();
                const update = vi.fn(() => {
                    throw new Error("boom");
                });

                const run = runThreshold({ direction: "in", animated: true, update });
                await vi.advanceTimersByTimeAsync(1000);

                expect(logged).toHaveBeenCalledOnce();
                expect(logged.mock.calls[0][1]).toEqual(new Error("boom"));

                finish();
                await expect(run).resolves.toBeUndefined();
                expect(attributeValue()).toBeNull();
                logged.mockRestore();
            });
        });

        describe("two overlapping runs", () => {
            const stubControlledTransitions = () => {
                const finishers: Array<() => void> = [];

                Object.defineProperty(document, "startViewTransition", {
                    value: (update: () => void) => {
                        update();

                        return {
                            ready: Promise.resolve(),
                            finished: new Promise<void>((resolve) => finishers.push(resolve)),
                            updateCallbackDone: Promise.resolve(),
                        };
                    },
                    configurable: true,
                });

                return finishers;
            };

            it("does not let the earlier run take the later run's mark off", async () => {
                const finishers = stubControlledTransitions();

                const earlier = runThreshold({ direction: "in", animated: true, update: vi.fn() });
                const later = runThreshold({ direction: "out", animated: true, update: vi.fn() });

                finishers[0]();
                await earlier;

                expect(attributeValue()).toBe("out");

                finishers[1]();
                await later;

                expect(attributeValue()).toBeNull();
            });

            it("is clear once both have finished, whichever finishes first", async () => {
                const finishers = stubControlledTransitions();

                const earlier = runThreshold({ direction: "in", animated: false, update: vi.fn() });
                const later = runThreshold({ direction: "in", animated: false, update: vi.fn() });

                finishers[1]();
                await later;
                finishers[0]();
                await earlier;

                expect(attributeValue()).toBeNull();
            });

            it("runs each update exactly once", async () => {
                const finishers = stubControlledTransitions();
                const first = vi.fn();
                const second = vi.fn();

                const earlier = runThreshold({ direction: "in", animated: true, update: first });
                const later = runThreshold({ direction: "out", animated: true, update: second });
                finishers.forEach((finish) => finish());
                await Promise.all([earlier, later]);

                expect(first).toHaveBeenCalledOnce();
                expect(second).toHaveBeenCalledOnce();
            });
        });

        it("still finishes cleanly when the browser skips the animation", async () => {
            stubViewTransition({ ready: "reject" });
            const update = vi.fn();

            await expect(runThreshold({ direction: "in", animated: true, update })).resolves.toBeUndefined();

            expect(update).toHaveBeenCalledOnce();
            expect(attributeValue()).toBeNull();
            expect(playSwirlSound).not.toHaveBeenCalled();
        });
    });

    describe("without View Transitions", () => {
        it("swaps at once, runs the update once and never marks <html>", async () => {
            const update = vi.fn(() => {
                expect(attributeValue()).toBeNull();
            });

            await runThreshold({ direction: "in", animated: true, soundUrl: "/swirl.mp3", update });

            expect(update).toHaveBeenCalledOnce();
            expect(attributeValue()).toBeNull();
            expect(playSwirlSound).not.toHaveBeenCalled();
        });
    });

    describe("the swirl sound", () => {
        it("plays on the way in when animated, then stops with the transition", async () => {
            stubViewTransition();

            await runThreshold({ direction: "in", animated: true, soundUrl: "/swirl.mp3", update: vi.fn() });

            expect(playSwirlSound).toHaveBeenCalledExactlyOnceWith("/swirl.mp3");
            expect(stopSound).toHaveBeenCalledOnce();
        });

        it("starts only when the animation is ready, not when the transition is called", async () => {
            let ready = () => {};
            Object.defineProperty(document, "startViewTransition", {
                value: (update: () => void) => {
                    update();
                    return {
                        ready: new Promise<void>((resolve) => {
                            ready = resolve;
                        }),
                        finished: Promise.resolve(),
                        updateCallbackDone: Promise.resolve(),
                    };
                },
                configurable: true,
            });

            await runThreshold({ direction: "in", animated: true, soundUrl: "/swirl.mp3", update: vi.fn() });
            ready();
            await Promise.resolve();

            expect(playSwirlSound).not.toHaveBeenCalled();
        });

        it.each([
            ["is silent", { direction: "in", animated: true }],
            ["stays silent when not animated", { direction: "in", animated: false, soundUrl: "/swirl.mp3" }],
            ["stays silent on the way out", { direction: "out", animated: true, soundUrl: "/swirl.mp3" }],
        ] as const)("%s", async (_name, run) => {
            stubViewTransition();

            await runThreshold({ ...run, update: vi.fn() });

            expect(playSwirlSound).not.toHaveBeenCalled();
        });
    });

    describe("the stylesheet", () => {
        const css = readFileSync(join(__dirname, "threshold.css"), "utf8");

        it("matches only through the attribute the run sets, so nothing else on the site is affected", () => {
            const selectors = css.match(/^html[^{]*\{/gm) ?? [];
            const rules = css.match(/[^{}]+(?=\{)/g) ?? [];
            const viewTransitionRules = rules.filter((rule) => rule.includes("::view-transition"));

            expect(selectors.length).toBeGreaterThan(0);
            expect(viewTransitionRules.length).toBeGreaterThan(0);

            for (const rule of viewTransitionRules) {
                expect(rule).toContain(`html[${thresholdAttribute}`);
            }

            expect(css).not.toContain("view-transition-name");
        });

        it("spins only in the animated in-run and never in the crossfade", () => {
            const spinRules = css.match(/[^{}]+\{[^{}]*threshold-spin-away[^{}]*\}/g) ?? [];

            expect(spinRules).toHaveLength(1);
            expect(spinRules[0]).toContain(`html[${thresholdAttribute}="in"]`);
            expect(css).toContain("rotate(540deg) scale(4)");
        });

        it("keeps the spin, the flash and the fades behind the operating system's reduced-motion query", () => {
            const opener = "@media (prefers-reduced-motion: no-preference) {";
            const start = css.indexOf(opener);

            expect(start).toBeGreaterThanOrEqual(0);
            expect(css.indexOf("@media")).toBe(start);
            expect(css.split("@media")).toHaveLength(2);

            let depth = 1;
            let end = start + opener.length;

            while (depth > 0) {
                depth += css[end] === "{" ? 1 : css[end] === "}" ? -1 : 0;
                end += 1;
            }

            const gated = css.slice(start + opener.length, end);
            const ungated = css.slice(0, start) + css.slice(end);

            for (const name of ["threshold-spin-away", "threshold-ground-in", "threshold-reveal-in"]) {
                expect(gated).toContain(`animation: ${name} `);
                expect(ungated).not.toMatch(new RegExp(`animation:\\s*${name}`));
            }

            expect(gated).toContain("animation: threshold-fade-out ");
            expect(gated).toContain("animation: threshold-fade-in ");
            expect(ungated).not.toMatch(/animation:\s*threshold-fade/);
        });

        it("flashes white over the whole viewport whatever the snapshot, by switching the ground to white", () => {
            const ground = css.match(/@keyframes threshold-ground-in \{[\s\S]*?\n\}/)?.[0] ?? "";

            expect(ground).toContain("background-color: #000");
            expect(ground).toContain("background-color: #fff");
            expect(css).not.toContain("brightness");
        });
    });
});
