import { describe, it, expect } from "vitest";
import { isProductionHost } from "./production-host";

describe("isProductionHost", () => {
    it.each(["www.fabrizioduroni.it", "fabrizioduroni.it"])("counts %s", (hostName) => {
        expect(isProductionHost(hostName)).toBe(true);
    });

    it.each([
        "localhost",
        "127.0.0.1",
        "192.168.0.25",
        "x-y.vercel.app",
        "fabrizioduroni-it.vercel.app",
        "www-fabrizioduroni-it.translate.goog",
        "",
    ])("treats %s as Test Traffic", (hostName) => {
        expect(isProductionHost(hostName)).toBe(false);
    });

    it.each(["www.fabrizioduroni.it.evil.com", "evilfabrizioduroni.it", "evil.com/www.fabrizioduroni.it"])(
        "matches the host name exactly, so %s does not count",
        (hostName) => {
            expect(isProductionHost(hostName)).toBe(false);
        },
    );
});
