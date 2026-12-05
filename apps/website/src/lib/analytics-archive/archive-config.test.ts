import { describe, it, expect } from "vitest";
import { assertAnalyticsCredentials } from "./archive-config";

describe("archive-config", () => {
    describe("assertAnalyticsCredentials", () => {
        it("passes when the three GA4 variables are set", () => {
            expect(() =>
                assertAnalyticsCredentials({
                    GOOGLE_ANALYTICS_PROPERTY_ID: "1",
                    GOOGLE_ANALYTICS_SA_CLIENT_EMAIL: "sa@example.com",
                    GOOGLE_ANALYTICS_SA_PRIVATE_KEY: "key",
                }),
            ).not.toThrow();
        });

        it("names every missing variable, and never a value", () => {
            expect(() => assertAnalyticsCredentials({ GOOGLE_ANALYTICS_SA_CLIENT_EMAIL: "sa@example.com" })).toThrow(
                "Missing GA4 credentials: GOOGLE_ANALYTICS_PROPERTY_ID, GOOGLE_ANALYTICS_SA_PRIVATE_KEY.",
            );
        });

        it("treats an empty variable as missing", () => {
            expect(() =>
                assertAnalyticsCredentials({
                    GOOGLE_ANALYTICS_PROPERTY_ID: "",
                    GOOGLE_ANALYTICS_SA_CLIENT_EMAIL: "x",
                    GOOGLE_ANALYTICS_SA_PRIVATE_KEY: "x",
                }),
            ).toThrow(/GOOGLE_ANALYTICS_PROPERTY_ID/);
        });
    });
});
