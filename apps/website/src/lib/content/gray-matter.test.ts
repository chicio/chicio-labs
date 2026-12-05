import { afterEach, describe, it, expect, vi } from "vitest";

const { mockReadFileSync, mockMatter } = vi.hoisted(() => ({
    mockReadFileSync: vi.fn(() => ""),
    mockMatter: vi.fn(),
}));

vi.mock("fs", () => ({
    default: { readFileSync: mockReadFileSync },
}));

vi.mock("gray-matter", () => ({
    default: mockMatter,
}));

import { grayMatterContent } from "./gray-matter";

const baseFrontmatter = {
    title: "Test Post",
    description: "A test post",
    date: new Date("2024-01-01"),
    tags: ["react"],
    image: "/image.jpg",
};

describe("grayMatterContent", () => {
    describe("authors resolution", () => {
        it("throws when a frontmatter author id has no matching definition", () => {
            mockMatter.mockReturnValue({
                data: { ...baseFrontmatter, authors: ["unknown_author"] },
                content: "content",
            });

            expect(() => grayMatterContent("/fake/path/content.mdx")).toThrow(
                'Unknown author id "unknown_author" referenced in /fake/path/content.mdx',
            );
        });

        it("resolves a known author id into a full Author object", () => {
            mockMatter.mockReturnValue({
                data: { ...baseFrontmatter, authors: ["fabrizio_duroni"] },
                content: "content",
            });

            const result = grayMatterContent("/fake/path/content.mdx");

            expect(result.frontmatter.authors).toHaveLength(1);
            expect(result.frontmatter.authors[0].id).toBe("fabrizio_duroni");
            expect(result.frontmatter.authors[0].name).toBe("Fabrizio Duroni");
        });
    });

    describe("dates", () => {
        const originalTimezone = process.env.TZ;

        afterEach(() => {
            if (originalTimezone === undefined) {
                delete process.env.TZ;
            } else {
                process.env.TZ = originalTimezone;
            }
        });

        it.each(["America/Los_Angeles", "Asia/Tokyo", "UTC"])(
            "reads the YAML date as the same calendar day in %s",
            (timezone) => {
                process.env.TZ = timezone;
                mockMatter.mockReturnValue({
                    data: { ...baseFrontmatter, date: new Date("2024-03-04T00:00:00Z"), authors: [] },
                    content: "content",
                });

                const { date } = grayMatterContent("/fake/path/content.mdx").frontmatter;

                expect(date).toEqual({ year: 2024, month: 3, day: 4, formatted: "Mar 04, 2024" });
            },
        );

        it("keeps the last hours of a UTC day on that day in a timezone ahead of UTC", () => {
            process.env.TZ = "Asia/Tokyo";
            mockMatter.mockReturnValue({
                data: { ...baseFrontmatter, date: new Date("2024-12-31T23:30:00Z"), authors: [] },
                content: "content",
            });

            const { date } = grayMatterContent("/fake/path/content.mdx").frontmatter;

            expect(date).toMatchObject({ year: 2024, month: 12, day: 31 });
        });

        it("parses the optional updated field like the date", () => {
            mockMatter.mockReturnValue({
                data: { ...baseFrontmatter, updated: new Date("2025-02-10T00:00:00Z"), authors: [] },
                content: "content",
            });

            const { updated } = grayMatterContent("/fake/path/content.mdx").frontmatter;

            expect(updated).toEqual({ year: 2025, month: 2, day: 10, formatted: "Feb 10, 2025" });
        });

        it("leaves updated out when the frontmatter does not set it", () => {
            mockMatter.mockReturnValue({
                data: { ...baseFrontmatter, authors: [] },
                content: "content",
            });

            const { frontmatter } = grayMatterContent("/fake/path/content.mdx");

            expect(frontmatter).not.toHaveProperty("updated");
        });
    });

    describe("metadata resolution", () => {
        it("passes the raw frontmatter metadata through untouched when no adapter is given", () => {
            mockMatter.mockReturnValue({
                data: { ...baseFrontmatter, authors: [], metadata: { releaseYear: "1989" } },
                content: "content",
            });

            const result = grayMatterContent("/fake/path/content.mdx");

            expect(result.frontmatter.metadata).toEqual({ releaseYear: "1989" });
        });

        it("is undefined when the frontmatter has no metadata and no adapter is given", () => {
            mockMatter.mockReturnValue({
                data: { ...baseFrontmatter, authors: [] },
                content: "content",
            });

            const result = grayMatterContent("/fake/path/content.mdx");

            expect(result.frontmatter.metadata).toBeUndefined();
        });

        it("uses the adapter's return value when an adapter is given", () => {
            mockMatter.mockReturnValue({
                data: { ...baseFrontmatter, authors: [], metadata: { releaseYear: "1989" } },
                content: "content",
            });
            const adapter = vi.fn(() => ({ transformed: true }));

            const result = grayMatterContent("/fake/path/content.mdx", adapter);

            expect(adapter).toHaveBeenCalledWith({ releaseYear: "1989" });
            expect(result.frontmatter.metadata).toEqual({ transformed: true });
        });
    });
});
