import { describe, it, expect } from "vitest";
import { titleFor } from "./page-title";

describe("titleFor", () => {
    it("suffixes the page's own title with the site name", () => {
        expect(titleFor("Archive")).toBe("Archive | Chicio Coding");
    });
});
