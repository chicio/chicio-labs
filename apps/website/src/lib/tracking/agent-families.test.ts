import { describe, it, expect } from "vitest";
import { agentFamilies, identifyAgentFamily } from "./agent-families";

describe("agent families", () => {
    describe("identifyAgentFamily", () => {
        it("recognizes a user agent family in an HTML request", () => {
            expect(
                identifyAgentFamily(
                    "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0",
                    "html",
                ),
            ).toEqual({ name: "ChatGPT-User", purpose: "user" });
        });

        it("matches case-insensitively", () => {
            expect(identifyAgentFamily("mozilla/5.0 (compatible; gptbot/1.2)", "html")).toEqual({
                name: "GPTBot",
                purpose: "training",
            });
        });

        it("recognizes search and training families in an HTML request", () => {
            expect(identifyAgentFamily("Mozilla/5.0 (compatible; OAI-SearchBot/1.0)", "html")?.purpose).toBe(
                "search",
            );
            expect(identifyAgentFamily("Mozilla/5.0 (compatible; ClaudeBot/1.0)", "html")?.purpose).toBe(
                "training",
            );
        });

        it("keeps Claude-SearchBot apart from ClaudeBot", () => {
            expect(identifyAgentFamily("Mozilla/5.0 (compatible; Claude-SearchBot/1.0)", "html")).toEqual({
                name: "Claude-SearchBot",
                purpose: "search",
            });
        });

        it("does not mistake Safari for Applebot", () => {
            expect(
                identifyAgentFamily(
                    "Mozilla/5.0 (Macintosh) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15",
                    "html",
                ),
            ).toBeNull();
        });

        it("ignores generic HTTP clients when they fetch HTML", () => {
            expect(identifyAgentFamily("curl/8.4.0", "html")).toBeNull();
            expect(identifyAgentFamily("python-requests/2.31", "html")).toBeNull();
        });

        it("counts generic HTTP clients that ask for the Markdown Representation", () => {
            expect(identifyAgentFamily("curl/8.4.0", "markdown")).toEqual({ name: "curl", purpose: "tool" });
        });

        it("prefers node-fetch over node", () => {
            expect(identifyAgentFamily("node-fetch/1.0", "markdown")?.name).toBe("node-fetch");
            expect(identifyAgentFamily("node", "markdown")?.name).toBe("node");
        });

        it("labels an unknown Markdown request Other, with the tool purpose", () => {
            expect(identifyAgentFamily("SomethingNew/1.0", "markdown")).toEqual({ name: "Other", purpose: "tool" });
            expect(identifyAgentFamily("", "markdown")).toEqual({ name: "Other", purpose: "tool" });
        });

        it("ignores classic search crawlers and browsers in an HTML request", () => {
            expect(identifyAgentFamily("Mozilla/5.0 (compatible; Googlebot/2.1)", "html")).toBeNull();
            expect(identifyAgentFamily("Mozilla/5.0 (compatible; bingbot/2.0)", "html")).toBeNull();
            expect(identifyAgentFamily("Mozilla/5.0 Chrome/120", "html")).toBeNull();
        });

        it("lets a named family win over the tool fallback on a Markdown request", () => {
            expect(identifyAgentFamily("ClaudeBot/1.0", "markdown")).toEqual({
                name: "ClaudeBot",
                purpose: "training",
            });
        });
    });

    describe("agentFamilies", () => {
        it("has unique names", () => {
            const names = agentFamilies.map((candidate) => candidate.name);
            expect(new Set(names).size).toBe(names.length);
        });
    });
});
