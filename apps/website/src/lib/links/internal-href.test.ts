import { describe, it, expect } from "vitest";
import { isInternalHref } from "./internal-href";

describe("isInternalHref", () => {
    describe("internal", () => {
        it.each(["/", "/blog", "/blog/posts/2", "/blog?page=2", "/blog#comments", "/a//b", "/#top"])(
            "treats %s as internal",
            (href) => {
                expect(isInternalHref(href)).toBe(true);
            },
        );
    });

    describe("not internal", () => {
        it.each([
            "#heading",
            "",
            "mailto:me@example.com",
            "tel:+39000000",
            "https://www.fabrizioduroni.it/blog",
            "http://example.com",
            "//example.com/blog",
            "/\\example.com",
            "blog/posts",
            "./blog",
            "../blog",
            " /blog",
            "javascript:alert(1)",
        ])("treats %j as not internal", (href) => {
            expect(isInternalHref(href)).toBe(false);
        });

        it("treats a missing href as not internal", () => {
            expect(isInternalHref(undefined)).toBe(false);
        });
    });

    describe("robustness", () => {
        it("never throws and only accepts strings that start with a single slash", () => {
            const alphabet = ["/", "\\", "#", ":", "a", " ", "?", "\u0000", "é"];
            for (let seed = 0; seed < 2000; seed++) {
                let value = "";
                let state = seed + 1;
                for (let index = 0; index < (seed % 6); index++) {
                    state = (state * 1103515245 + 12345) % 2147483648;
                    value += alphabet[state % alphabet.length];
                }

                const expected = /^\/(?![/\\])/.test(value);
                expect(isInternalHref(value)).toBe(expected);
            }
        });
    });
});
