import { test, expect, type Page } from "./fixtures";

const vercelScripts = ["**/_vercel/insights/script.js", "**/_vercel/speed-insights/script.js"];
const googleTagManager = "https://www.googletagmanager.com/**";

const trackRequests = async (page: Page) => {
    const requested: string[] = [];
    const googleTagManagerHits: string[] = [];
    page.on("request", (request) => requested.push(request.url()));

    for (const pattern of vercelScripts) {
        await page.route(pattern, (route) => route.fulfill({ contentType: "text/javascript", body: "" }));
    }
    await page.route(googleTagManager, (route) => {
        googleTagManagerHits.push(route.request().url());
        return route.fulfill({ contentType: "text/javascript", body: "" });
    });

    return {
        requestedVercelInsights: () => requested.some((url) => url.includes("/_vercel/insights/script.js")),
        requestedVercelSpeedInsights: () => requested.some((url) => url.includes("/_vercel/speed-insights/script.js")),
        requestedGoogleTagManager: () =>
            requested.some((url) => url.includes("googletagmanager.com")) || googleTagManagerHits.length > 0,
        mockedGoogleTagManagerHits: () => googleTagManagerHits.length,
        unmockedGoogleTagManagerRequests: () =>
            requested.filter((url) => url.includes("googletagmanager.com")).length - googleTagManagerHits.length,
    };
};

test.describe("Consent and analytics scripts", () => {
    test("loads Vercel Web Analytics and Speed Insights before any consent decision, and not Google Analytics", async ({
        page,
    }) => {
        const requests = await trackRequests(page);

        await page.goto("/blog");
        await expect(page.getByRole("button", { name: /wake up/i })).toBeVisible({ timeout: 15000 });

        await expect.poll(requests.requestedVercelInsights).toBe(true);
        await expect.poll(requests.requestedVercelSpeedInsights).toBe(true);
        await page.waitForLoadState("networkidle");
        expect(requests.requestedGoogleTagManager()).toBe(false);
    });

    test("does not load Google Analytics after the visitor rejects", async ({ page }) => {
        const requests = await trackRequests(page);

        await page.goto("/blog");
        await page.getByRole("button", { name: /sleep/i }).click();

        await expect.poll(requests.requestedVercelInsights).toBe(true);
        await page.waitForLoadState("networkidle");
        expect(requests.requestedGoogleTagManager()).toBe(false);
    });

    test("loads Google Analytics after the visitor accepts", async ({ page }) => {
        const requests = await trackRequests(page);

        await page.goto("/blog");
        const accept = page.getByRole("button", { name: /wake up/i });
        await expect(accept).toBeVisible({ timeout: 15000 });
        expect(requests.requestedGoogleTagManager()).toBe(false);

        await accept.click();

        await expect.poll(requests.mockedGoogleTagManagerHits).toBeGreaterThan(0);
        expect(requests.unmockedGoogleTagManagerRequests()).toBe(0);
    });
});
