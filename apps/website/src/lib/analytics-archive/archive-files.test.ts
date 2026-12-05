import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, it, expect } from "vitest";
import type { ArchiveReport, MonthArchive } from "@/types/content/analytics-archive";
import {
    archiveFilePath,
    listArchivedMonths,
    parseMonthArchive,
    serializeMonthArchive,
    writeMonthArchive,
} from "./archive-files";
import { missingMonths } from "./archive-months";

const report = (rows: ArchiveReport["rows"] = []): ArchiveReport => ({
    dimensions: ["browser"],
    metrics: ["totalUsers"],
    rows,
});

const split = () => ({ people: report([[["Chrome"], [4]]]), agents: report() });

const archive = (month = "2026-01"): MonthArchive => ({
    month,
    totals: { screenPageViews: 120, totalUsers: 40, sessions: 55, eventCount: 900 },
    daily: {
        dimensions: ["date", "eventName", "contentType"],
        metrics: ["screenPageViews", "sessions", "eventCount"],
        rows: [
            [
                ["20260101", "page_view", "(not set)"],
                [7, 4, 20],
            ],
            [
                ["20260102", "page_view", "markdown"],
                [3, 0, 3],
            ],
        ],
    },
    pages: {
        dimensions: ["pagePath", "contentType"],
        metrics: ["screenPageViews"],
        rows: [[["/a", "(not set)"], [5]]],
    },
    pageAgentFetches: { dimensions: ["pagePath"], metrics: ["eventCount"], rows: [] },
    breakdowns: { continent: split(), deviceCategory: split(), browser: split(), operatingSystem: split() },
    agentFetches: { dimensions: ["customEvent:agent_family"], metrics: ["eventCount"], rows: [] },
});

describe("archive-files", () => {
    let dir: string;

    beforeEach(() => {
        dir = fs.mkdtempSync(path.join(os.tmpdir(), "analytics-archive-"));
    });

    afterEach(() => {
        fs.rmSync(dir, { recursive: true, force: true });
    });

    describe("serializeMonthArchive", () => {
        it("writes 2-space JSON, one line per row, with a trailing newline", () => {
            const text = serializeMonthArchive(archive());

            expect(text.endsWith("}\n")).toBe(true);
            expect(text).toContain('  "month": "2026-01",\n');
            expect(text).toContain(
                '    "rows": [\n      [["20260101","page_view","(not set)"],[7,4,20]],\n      [["20260102","page_view","markdown"],[3,0,3]]\n    ]',
            );
            expect(text).toContain('"rows": []');
        });

        it("is stable: the same archive always gives the same bytes and parses back to itself", () => {
            const first = serializeMonthArchive(archive());

            expect(serializeMonthArchive(archive())).toBe(first);
            expect(parseMonthArchive(first)).toEqual(archive());
            expect(serializeMonthArchive(parseMonthArchive(first))).toBe(first);
        });
    });

    describe("writeMonthArchive", () => {
        it("writes one file named after the month and leaves no partial file behind", () => {
            const target = writeMonthArchive(dir, archive("2026-03"));

            expect(target).toBe(archiveFilePath(dir, "2026-03"));
            expect(fs.readdirSync(dir)).toEqual(["2026-03.json"]);
            expect(fs.readFileSync(target, "utf8")).toBe(serializeMonthArchive(archive("2026-03")));
        });

        it("fails and writes nothing when a value would not survive the file, such as a NaN", () => {
            const broken: MonthArchive = { ...archive("2026-03"), totals: { ...archive().totals, sessions: NaN } };

            expect(() => writeMonthArchive(dir, broken)).toThrow(/valid Analytics Archive/);
            expect(fs.readdirSync(dir)).toEqual([]);
        });

        it("fails and writes nothing when the month is not a valid archive month", () => {
            const misnamed: MonthArchive = { ...archive("2026-03"), month: "2026-3" };

            expect(() => writeMonthArchive(dir, misnamed)).toThrow();
            expect(fs.readdirSync(dir)).toEqual([]);
        });

        it("refuses to rewrite a month that is already archived", () => {
            writeMonthArchive(dir, archive("2026-03"));
            const before = fs.readFileSync(archiveFilePath(dir, "2026-03"), "utf8");

            expect(() =>
                writeMonthArchive(dir, { ...archive("2026-03"), totals: { ...archive().totals, sessions: 1 } }),
            ).toThrow(/already archived/);
            expect(fs.readFileSync(archiveFilePath(dir, "2026-03"), "utf8")).toBe(before);
        });
    });

    describe("listArchivedMonths", () => {
        it("lists the months that have a file, sorted, ignoring everything else", () => {
            fs.writeFileSync(path.join(dir, "2026-02.json"), "{}");
            fs.writeFileSync(path.join(dir, "2022-09.json"), "{}");
            fs.writeFileSync(path.join(dir, "2026-13.json"), "{}");
            fs.writeFileSync(path.join(dir, "README.md"), "");
            fs.writeFileSync(path.join(dir, "historical-2017-2022.jpeg"), "");
            fs.writeFileSync(path.join(dir, "2026-03.json.partial"), "");

            expect(listArchivedMonths(dir)).toEqual(["2022-09", "2026-02"]);
        });
    });

    describe("parseMonthArchive", () => {
        it("rejects a file that is not an archive month", () => {
            expect(() => parseMonthArchive("{}")).toThrow(/valid Analytics Archive/);
            expect(() => parseMonthArchive(JSON.stringify({ ...archive(), month: "202601" }))).toThrow();
            expect(() => parseMonthArchive(JSON.stringify({ ...archive(), totals: { sessions: 1 } }))).toThrow();
        });

        it("rejects a row whose width does not match its report", () => {
            const broken = {
                ...archive(),
                pages: {
                    ...archive().pages,
                    rows: [
                        [
                            ["/a", "(not set)"],
                            [1, 2],
                        ],
                    ],
                },
            };

            expect(() => parseMonthArchive(JSON.stringify(broken))).toThrow();
        });

        it("rejects a month without its per-page Agent Fetches", () => {
            const { pageAgentFetches: _pageAgentFetches, ...rest } = archive();

            expect(() => parseMonthArchive(JSON.stringify(rest))).toThrow();
        });

        it("rejects a missing breakdown", () => {
            const { continent: _continent, ...rest } = archive().breakdowns;

            expect(() => parseMonthArchive(JSON.stringify({ ...archive(), breakdowns: rest }))).toThrow();
        });
    });

    describe("committed Analytics Archive", () => {
        const committed = path.join(process.cwd(), "docs/analytics");

        it("holds at least one month, with no gap from the first to the last", () => {
            const months = listArchivedMonths(committed);

            expect(months.length).toBeGreaterThan(0);
            expect(missingMonths(months[0], months[months.length - 1], months)).toEqual([]);
        });

        it("holds only valid months, each in the file named after it", () => {
            const months = listArchivedMonths(committed);

            expect(months.length).toBeGreaterThan(0);

            for (const month of months) {
                const parsed = parseMonthArchive(fs.readFileSync(archiveFilePath(committed, month), "utf8"));

                expect(parsed.month).toBe(month);
            }
        });

        it("is stored exactly as the serializer writes it", () => {
            for (const month of listArchivedMonths(committed)) {
                const text = fs.readFileSync(archiveFilePath(committed, month), "utf8");

                expect(serializeMonthArchive(parseMonthArchive(text))).toBe(text);
            }
        });
    });
});
