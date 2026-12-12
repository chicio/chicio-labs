import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
    hasMatrixBackgroundMusicBoomPlayed,
    hasMatrixBackgroundMusicStartedInTab,
    markMatrixBackgroundMusicStartedInTab,
    resetMatrixBackgroundMusicTabMarks,
    takeMatrixBackgroundMusicBoom,
} from "./matrix-background-music-tab";

const throwingStorage = {
    getItem: () => {
        throw new DOMException("denied", "SecurityError");
    },
    setItem: () => {
        throw new DOMException("denied", "SecurityError");
    },
};

const keys = () => Array.from({ length: sessionStorage.length }, (_, index) => sessionStorage.key(index));

describe("Matrix Background Music tab marks", () => {
    beforeEach(() => {
        sessionStorage.clear();
        resetMatrixBackgroundMusicTabMarks();
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    describe("takeMatrixBackgroundMusicBoom", () => {
        it("is true once per page load and false from then on", () => {
            expect(takeMatrixBackgroundMusicBoom()).toBe(true);
            expect(takeMatrixBackgroundMusicBoom()).toBe(false);
            expect(takeMatrixBackgroundMusicBoom()).toBe(false);
        });

        it("is not marked as played until it is taken", () => {
            expect(hasMatrixBackgroundMusicBoomPlayed()).toBe(false);
            expect(keys()).toHaveLength(0);

            takeMatrixBackgroundMusicBoom();

            expect(hasMatrixBackgroundMusicBoomPlayed()).toBe(true);
        });

        it("is false in a second page load of the same tab, which shares its sessionStorage", async () => {
            expect(takeMatrixBackgroundMusicBoom()).toBe(true);

            vi.resetModules();
            const reloaded = await import("./matrix-background-music-tab");

            expect(reloaded.hasMatrixBackgroundMusicBoomPlayed()).toBe(true);
            expect(reloaded.takeMatrixBackgroundMusicBoom()).toBe(false);
        });

        it("is true again in a new tab, which starts with an empty sessionStorage", async () => {
            expect(takeMatrixBackgroundMusicBoom()).toBe(true);

            sessionStorage.clear();
            vi.resetModules();
            const another = await import("./matrix-background-music-tab");

            expect(another.takeMatrixBackgroundMusicBoom()).toBe(true);
        });

        it("remembers the tab's boom under a fabrizioduroni_ key", () => {
            takeMatrixBackgroundMusicBoom();

            expect(keys()).toHaveLength(1);
            expect(keys()[0]).toMatch(/^fabrizioduroni_/);
        });

        it("is once per page load when sessionStorage throws, and never throws", async () => {
            vi.stubGlobal("sessionStorage", throwingStorage);

            expect(takeMatrixBackgroundMusicBoom()).toBe(true);
            expect(takeMatrixBackgroundMusicBoom()).toBe(false);
            expect(hasMatrixBackgroundMusicBoomPlayed()).toBe(true);

            vi.resetModules();
            const reloaded = await import("./matrix-background-music-tab");

            expect(reloaded.takeMatrixBackgroundMusicBoom()).toBe(true);
        });

        it("is once per page load when sessionStorage is not there at all", () => {
            vi.stubGlobal("sessionStorage", undefined);

            expect(takeMatrixBackgroundMusicBoom()).toBe(true);
            expect(takeMatrixBackgroundMusicBoom()).toBe(false);
        });

        it("is true again once the page's own record is reset in a tab with no mark", () => {
            takeMatrixBackgroundMusicBoom();
            sessionStorage.clear();

            resetMatrixBackgroundMusicTabMarks();

            expect(takeMatrixBackgroundMusicBoom()).toBe(true);
        });
    });

    describe("the started mark", () => {
        it("is absent in a tab where the music has not started", () => {
            expect(hasMatrixBackgroundMusicStartedInTab()).toBe(false);
        });

        it("is present once marked, in a later page load of the tab, under a fabrizioduroni_ key", async () => {
            markMatrixBackgroundMusicStartedInTab();

            expect(keys()).toHaveLength(1);
            expect(keys()[0]).toMatch(/^fabrizioduroni_/);

            vi.resetModules();
            const reloaded = await import("./matrix-background-music-tab");

            expect(reloaded.hasMatrixBackgroundMusicStartedInTab()).toBe(true);
        });

        it("is a different key from the boom's, and neither implies the other", () => {
            markMatrixBackgroundMusicStartedInTab();
            expect(hasMatrixBackgroundMusicBoomPlayed()).toBe(false);

            sessionStorage.clear();
            takeMatrixBackgroundMusicBoom();
            expect(hasMatrixBackgroundMusicStartedInTab()).toBe(false);
        });

        it("is never there, and never throws, when sessionStorage throws", () => {
            vi.stubGlobal("sessionStorage", throwingStorage);

            expect(() => markMatrixBackgroundMusicStartedInTab()).not.toThrow();
            expect(hasMatrixBackgroundMusicStartedInTab()).toBe(false);
        });

        it("is never there when sessionStorage is not there at all", () => {
            vi.stubGlobal("sessionStorage", undefined);

            expect(() => markMatrixBackgroundMusicStartedInTab()).not.toThrow();
            expect(hasMatrixBackgroundMusicStartedInTab()).toBe(false);
        });
    });
});
