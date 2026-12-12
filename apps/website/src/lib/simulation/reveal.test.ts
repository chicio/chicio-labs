import { describe, expect, it } from "vitest";
import { revealedScrollTop, type RevealGeometry } from "./reveal";

const geometry = (overrides: Partial<RevealGeometry>): RevealGeometry => ({
    itemTop: 10,
    itemBottom: 40,
    viewHeight: 100,
    scrollTop: 50,
    scrollHeight: 400,
    paddingTop: 0,
    paddingBottom: 0,
    ...overrides,
});

describe("revealedScrollTop", () => {
    describe("an item that fits", () => {
        it("leaves the scroll alone when the item is wholly visible", () => {
            expect(revealedScrollTop(geometry({ itemTop: 10, itemBottom: 40 }))).toBe(50);
        });

        it("leaves the scroll alone when the item touches both edges of the box", () => {
            expect(revealedScrollTop(geometry({ itemTop: 0, itemBottom: 100 }))).toBe(50);
            expect(revealedScrollTop(geometry({ itemTop: 70, itemBottom: 100 }))).toBe(50);
            expect(revealedScrollTop(geometry({ itemTop: 0, itemBottom: 30 }))).toBe(50);
        });

        it("scrolls down by just what the item sticks out below", () => {
            expect(revealedScrollTop(geometry({ itemTop: 80, itemBottom: 130 }))).toBe(80);
        });

        it("scrolls up by just what the item sticks out above", () => {
            expect(revealedScrollTop(geometry({ itemTop: -25, itemBottom: 5 }))).toBe(25);
        });

        it("scrolls down for an item below the box altogether", () => {
            expect(revealedScrollTop(geometry({ itemTop: 300, itemBottom: 330 }))).toBe(280);
        });

        it("scrolls up for an item above the box altogether", () => {
            expect(revealedScrollTop(geometry({ itemTop: -40, itemBottom: -10, scrollTop: 50 }))).toBe(10);
        });

        it("is idempotent: revealing again from the result changes nothing", () => {
            const first = revealedScrollTop(geometry({ itemTop: 80, itemBottom: 130 }));
            const second = revealedScrollTop(
                geometry({ itemTop: 80 - (first - 50), itemBottom: 130 - (first - 50), scrollTop: first }),
            );

            expect(second).toBe(first);
        });
    });

    describe("the ends of the content", () => {
        it("never scrolls below zero", () => {
            expect(revealedScrollTop(geometry({ itemTop: -80, itemBottom: -50, scrollTop: 20 }))).toBe(0);
        });

        it("never scrolls past the last scrollable position", () => {
            expect(revealedScrollTop(geometry({ itemTop: 150, itemBottom: 180, scrollTop: 250 }))).toBe(300);
        });

        it("stays at zero when the content does not overflow", () => {
            expect(
                revealedScrollTop(geometry({ itemTop: 150, itemBottom: 180, scrollTop: 0, scrollHeight: 100 })),
            ).toBe(0);
        });
    });

    describe("the scroll padding", () => {
        it("keeps an item below the top padding", () => {
            expect(revealedScrollTop(geometry({ itemTop: 5, itemBottom: 35, paddingTop: 20 }))).toBe(35);
        });

        it("keeps an item above the bottom padding", () => {
            expect(revealedScrollTop(geometry({ itemTop: 60, itemBottom: 90, paddingBottom: 20 }))).toBe(60);
        });

        it("leaves an item that is inside the padded box alone", () => {
            expect(
                revealedScrollTop(geometry({ itemTop: 20, itemBottom: 80, paddingTop: 20, paddingBottom: 20 })),
            ).toBe(50);
        });
    });

    describe("an item taller than the box", () => {
        it("shows its top, from below", () => {
            expect(revealedScrollTop(geometry({ itemTop: 60, itemBottom: 260 }))).toBe(110);
        });

        it("shows its top, from above", () => {
            expect(revealedScrollTop(geometry({ itemTop: -60, itemBottom: 140 }))).toBe(0);
        });

        it("stays put when its top is already at the top edge", () => {
            expect(revealedScrollTop(geometry({ itemTop: 0, itemBottom: 200 }))).toBe(50);
        });

        it("shows the top of an item taller than the padded box, though shorter than its two paddings added up", () => {
            expect(
                revealedScrollTop(geometry({ itemTop: 30, itemBottom: 120, paddingTop: 20, paddingBottom: 10 })),
            ).toBe(60);
        });

        it("treats an item exactly as tall as the padded box as too tall, and aligns its top", () => {
            expect(
                revealedScrollTop(geometry({ itemTop: 30, itemBottom: 100, paddingTop: 20, paddingBottom: 10 })),
            ).toBe(60);
        });
    });
});
