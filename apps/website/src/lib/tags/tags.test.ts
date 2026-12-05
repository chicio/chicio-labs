import { describe, it, expect } from "vitest";
import { generateTagSlug, tagSlugText } from "./tags";

describe("tags", () => {
    describe("tagSlugText", () => {
        it("joins the words of a tag with hyphens", () => {
            expect(tagSlugText("clean code")).toBe("clean-code");
        });

        it("leaves a single word and a hyphen already in the tag as they are", () => {
            expect(tagSlugText("react")).toBe("react");
            expect(tagSlugText("objective-c")).toBe("objective-c");
        });
    });

    describe("generateTagSlug", () => {
        describe("single-word tag", () => {
            it("produces the expected slug path", () => {
                expect(generateTagSlug("react")).toBe("/blog/tag/react");
            });
        });

        describe("multi-word tag", () => {
            it("joins words with hyphens", () => {
                expect(generateTagSlug("clean code")).toBe("/blog/tag/clean-code");
            });

            it("handles three-word tags", () => {
                expect(generateTagSlug("data structures algorithms")).toBe("/blog/tag/data-structures-algorithms");
            });
        });

        describe("edge cases", () => {
            it("preserves casing", () => {
                expect(generateTagSlug("TypeScript")).toBe("/blog/tag/TypeScript");
            });

            it("never ends with a trailing slash", () => {
                expect(generateTagSlug("swift").endsWith("/")).toBe(false);
                expect(generateTagSlug("clean code").endsWith("/")).toBe(false);
            });
        });
    });
});
