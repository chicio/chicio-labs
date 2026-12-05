import { describe, it, expect } from "vitest";
import type { ArchiveReport } from "@/types/content/analytics-archive";
import { cleanPagePath, cleanPagePaths } from "./archive-page-paths";

describe("archive-page-paths", () => {
    describe("cleanPagePath", () => {
        it("leaves a clean path alone", () => {
            expect(cleanPagePath("/blog/posts/an-article")).toBe("/blog/posts/an-article");
            expect(cleanPagePath("/")).toBe("/");
        });

        it.each([
            ["/blog/a?fbclid=abc", "/blog/a"],
            ["/blog/a?utm_source=x&utm_medium=y", "/blog/a"],
            ["/blog/a#comment-123", "/blog/a"],
            ["/blog/a?x=1#top", "/blog/a"],
            ["/blog/a#top?x=1", "/blog/a"],
        ])("strips a literal query string or fragment: %s", (raw, clean) => {
            expect(cleanPagePath(raw)).toBe(clean);
        });

        it.each([
            ["/blog/a%3Ffbclid=abc", "/blog/a"],
            ["/blog/a%3ffbclid=abc", "/blog/a"],
            ["/blog/a%23comment-123", "/blog/a"],
            ["/blog/a%23Comment-123", "/blog/a"],
            ["/blog/a%3F_x_tr_sl=en%23top", "/blog/a"],
            ["/blog/a%2523x", "/blog/a%2523x"],
        ])("strips a percent-encoded query string or fragment, in any case: %s", (raw, clean) => {
            expect(cleanPagePath(raw)).toBe(clean);
        });

        it("falls back to the root when nothing is left", () => {
            expect(cleanPagePath("?utm_source=x")).toBe("/");
            expect(cleanPagePath("%23top")).toBe("/");
        });
    });

    describe("cleanPagePaths", () => {
        const report = (rows: ArchiveReport["rows"]): ArchiveReport => ({
            dimensions: ["pagePath", "contentType"],
            metrics: ["screenPageViews", "eventCount"],
            rows,
        });

        it("merges the counts of rows that collapse onto the same clean path and other dimensions", () => {
            const cleaned = cleanPagePaths(
                report([
                    [
                        ["/a?fbclid=1", "(not set)"],
                        [2, 3],
                    ],
                    [
                        ["/a%3Futm_source=x", "(not set)"],
                        [1, 1],
                    ],
                    [
                        ["/a", "(not set)"],
                        [4, 5],
                    ],
                    [
                        ["/a#c-1", "markdown"],
                        [7, 0],
                    ],
                ]),
            );

            expect(cleaned.rows).toEqual([
                [
                    ["/a", "(not set)"],
                    [7, 9],
                ],
                [
                    ["/a", "markdown"],
                    [7, 0],
                ],
            ]);
        });

        it("keeps the report shape and sorts the rows by their dimensions", () => {
            const cleaned = cleanPagePaths(
                report([
                    [
                        ["/b", "(not set)"],
                        [1, 1],
                    ],
                    [
                        ["/a?x=1", "(not set)"],
                        [1, 1],
                    ],
                ]),
            );

            expect(cleaned.dimensions).toEqual(["pagePath", "contentType"]);
            expect(cleaned.metrics).toEqual(["screenPageViews", "eventCount"]);
            expect(cleaned.rows.map(([dimensions]) => dimensions[0])).toEqual(["/a", "/b"]);
        });

        it("cleans only the pagePath dimension", () => {
            const cleaned = cleanPagePaths({
                dimensions: ["contentType", "pagePath"],
                metrics: ["eventCount"],
                rows: [[["a?b", "/p?q"], [1]]],
            });

            expect(cleaned.rows).toEqual([[["a?b", "/p"], [1]]]);
        });

        it("returns the report untouched when it has no pagePath dimension", () => {
            const untouched: ArchiveReport = {
                dimensions: ["browser"],
                metrics: ["totalUsers"],
                rows: [[["a?b"], [1]]],
            };

            expect(cleanPagePaths(untouched)).toEqual(untouched);
        });
    });
});
