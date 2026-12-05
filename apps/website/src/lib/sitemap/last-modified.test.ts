import { describe, it, expect } from "vitest";
import { lastModifiedOf, newestLastModified } from "./last-modified";

const item = (date: [number, number, number], updated?: [number, number, number]) => ({
    frontmatter: {
        date: { year: date[0], month: date[1], day: date[2], formatted: "" },
        ...(updated && { updated: { year: updated[0], month: updated[1], day: updated[2], formatted: "" } }),
    },
});

describe("last-modified", () => {
    describe("lastModifiedOf", () => {
        it("is the published date at UTC midnight when nothing was updated", () => {
            expect(lastModifiedOf(item([2024, 3, 4]))).toEqual(new Date("2024-03-04T00:00:00.000Z"));
        });

        it("is the updated date when the frontmatter sets one", () => {
            expect(lastModifiedOf(item([2024, 3, 4], [2025, 1, 20]))).toEqual(new Date("2025-01-20T00:00:00.000Z"));
        });
    });

    describe("newestLastModified", () => {
        it("is undefined for no items", () => {
            expect(newestLastModified([])).toBeUndefined();
        });

        it("picks the newest item whatever the order", () => {
            const items = [item([2020, 1, 1]), item([2024, 6, 1]), item([2022, 1, 1])];

            expect(newestLastModified(items)).toEqual(new Date("2024-06-01T00:00:00.000Z"));
        });

        it("counts an update over the published date", () => {
            const items = [item([2024, 6, 1]), item([2019, 1, 1], [2025, 2, 2])];

            expect(newestLastModified(items)).toEqual(new Date("2025-02-02T00:00:00.000Z"));
        });
    });
});
