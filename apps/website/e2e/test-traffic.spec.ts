import { test, expect } from "./fixtures";

const analyticsRequests = [
    { name: "the Google tag", url: "https://www.googletagmanager.com/gtag/js?id=G-TEST", method: "GET" },
    { name: "a collection call", url: "https://www.google-analytics.com/g/collect?v=2", method: "POST" },
    { name: "a regional collection call", url: "https://region1.google-analytics.com/g/collect?v=2", method: "POST" },
];

test.describe("Test Traffic", () => {
    for (const { name, url, method } of analyticsRequests) {
        test(`never reaches Google: ${name} is answered by the fixture`, async ({ page }) => {
            await page.goto("/offline");

            const answer = await page.evaluate(
                async ([target, verb]) => {
                    const response = await fetch(target, { method: verb, body: verb === "POST" ? "x" : undefined });

                    return {
                        status: response.status,
                        body: await response.text(),
                        blocked: response.headers.get("x-test-traffic"),
                    };
                },
                [url, method],
            );

            expect(answer.blocked).toBe("blocked");
            expect(answer.body).toBe("");
            expect([200, 204]).toContain(answer.status);
        });
    }
});
