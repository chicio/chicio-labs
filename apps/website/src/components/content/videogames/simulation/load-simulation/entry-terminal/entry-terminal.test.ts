import { readFileSync } from "node:fs";
import path from "node:path";
import { compile } from "tailwindcss";
import { describe, expect, it } from "vitest";

const generatedCss = async () => {
    const source = readFileSync(path.join(import.meta.dirname, "entry-terminal.tsx"), "utf8");
    const candidates = source.split(/[\s"'`{}<>=;,]+/).filter(Boolean);
    const { build } = await compile("@tailwind utilities;");

    return build(candidates);
};

describe("EntryTerminal", () => {
    describe("the touch wording", () => {
        it("has both of its touch classes written out in the source, so Tailwind generates them", async () => {
            const css = await generatedCss();

            expect(css).toMatch(/@media \(hover:\s?none\) and \(pointer:\s?coarse\)/);
            expect(css).toMatch(/\.\\\[\\@media\\\(hover\\:none\\\)_and_\\\(pointer\\:coarse\\\)\\\]\\:hidden/);
            expect(css).toMatch(/\.\\\[\\@media\\\(hover\\:none\\\)_and_\\\(pointer\\:coarse\\\)\\\]\\:inline/);
        });
    });
});
