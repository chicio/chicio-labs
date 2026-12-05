import { test, expect, type Page } from "./fixtures";

const consentKey = "fabrizioduroni_cookieConsent";
const endpoint = "**/api/page-view";
const mocked = [
    "**/_vercel/insights/script.js",
    "**/_vercel/speed-insights/script.js",
    "https://www.googletagmanager.com/**",
];

const seedConsent = (page: Page, choice: "accepted" | "rejected") =>
    page.addInitScript(
        ([key, value]) => {
            localStorage.setItem(key, value);
        },
        [consentKey, choice],
    );

const recordPageViews = async (page: Page) => {
    const pageViews: { path: string; contentType: string | undefined }[] = [];

    for (const pattern of mocked) {
        await page.route(pattern, (route) => route.fulfill({ contentType: "text/javascript", body: "" }));
    }
    page.on("request", (request) => {
        if (request.url().endsWith("/api/page-view")) {
            pageViews.push({ path: request.postData() ?? "", contentType: request.headers()["content-type"] });
        }
    });
    await page.route(endpoint, (route) => route.fulfill({ status: 204 }));

    return pageViews;
};

const settle = async (page: Page) => {
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(500);
};

const leavePage = (page: Page) =>
    page.evaluate(() => {
        window.dispatchEvent(new Event("pagehide"));
    });

test.describe("Anonymous Page Views", () => {
    test("a visitor who accepted cookies reports nothing, Google Analytics counts the page", async ({ page }) => {
        await seedConsent(page, "accepted");
        const pageViews = await recordPageViews(page);

        await page.goto("/blog");
        await settle(page);

        expect(pageViews).toEqual([]);
    });

    test("a visitor who rejected cookies reports the page once, on load, as plain text", async ({ page }) => {
        await seedConsent(page, "rejected");
        const pageViews = await recordPageViews(page);

        await page.goto("/blog");
        await expect.poll(() => pageViews.length).toBe(1);
        await settle(page);

        expect(pageViews).toHaveLength(1);
        expect(pageViews[0].path).toBe("/blog");
        expect(pageViews[0].contentType).toMatch(/^text\/plain/);
    });

    test("a visitor who rejected cookies reports each page of a soft navigation", async ({ page }) => {
        await seedConsent(page, "rejected");
        const pageViews = await recordPageViews(page);

        await page.goto("/blog");
        await expect.poll(() => pageViews.length).toBe(1);

        await page.getByRole("link", { name: /home/i }).first().click();
        await expect(page).toHaveURL("/");
        await expect.poll(() => pageViews.length).toBe(2);

        expect(pageViews.map((pageView) => pageView.path)).toEqual(["/blog", "/"]);
    });

    test("an undecided visitor reports nothing while the banner is showing", async ({ page }) => {
        const pageViews = await recordPageViews(page);

        await page.goto("/blog");
        await expect(page.getByRole("button", { name: /sleep/i })).toBeVisible({ timeout: 15000 });
        await settle(page);

        expect(pageViews).toEqual([]);
    });

    test("an undecided visitor who rejects reports the page at that moment", async ({ page }) => {
        const pageViews = await recordPageViews(page);

        await page.goto("/blog");
        await page.getByRole("button", { name: /sleep/i }).click();

        await expect.poll(() => pageViews.length).toBe(1);
        await settle(page);

        expect(pageViews.map((pageView) => pageView.path)).toEqual(["/blog"]);
    });

    test("an undecided visitor who accepts reports nothing, not even on leaving", async ({ page }) => {
        const pageViews = await recordPageViews(page);

        await page.goto("/blog");
        await page.getByRole("button", { name: /wake up/i }).click({ timeout: 15000 });
        await settle(page);
        await leavePage(page);
        await settle(page);

        expect(pageViews).toEqual([]);
    });

    test("an undecided visitor who leaves with a soft navigation reports the page they left", async ({ page }) => {
        const pageViews = await recordPageViews(page);

        await page.goto("/blog");
        await expect(page.getByRole("button", { name: /sleep/i })).toBeVisible({ timeout: 15000 });

        await page.getByRole("link", { name: /home/i }).first().click();
        await expect(page).toHaveURL("/");
        await expect.poll(() => pageViews.length).toBe(1);
        await settle(page);

        expect(pageViews.map((pageView) => pageView.path)).toEqual(["/blog"]);
    });

    test("an undecided visitor whose page is hidden reports it once, however many events say so", async ({ page }) => {
        const pageViews = await recordPageViews(page);

        await page.goto("/blog");
        await expect(page.getByRole("button", { name: /sleep/i })).toBeVisible({ timeout: 15000 });

        await page.evaluate(() => {
            Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
            document.dispatchEvent(new Event("visibilitychange"));
            window.dispatchEvent(new Event("pagehide"));
        });

        await expect.poll(() => pageViews.length).toBe(1);
        await settle(page);

        expect(pageViews.map((pageView) => pageView.path)).toEqual(["/blog"]);
    });

    test("an undecided visitor who leaves with a full page load reports the page they left", async ({ page }) => {
        // Playwright does not see a request the browser dispatches while it unloads the page, so the beacon
        // is recorded where it is made, in storage that survives the navigation.
        await page.addInitScript(() => {
            const sendBeacon = navigator.sendBeacon.bind(navigator);
            navigator.sendBeacon = (url, data) => {
                const sent = JSON.parse(localStorage.getItem("beacons") ?? "[]");
                localStorage.setItem("beacons", JSON.stringify([...sent, [String(url), String(data)]]));

                return sendBeacon(url, data);
            };
        });
        await recordPageViews(page);

        await page.goto("/blog");
        await expect(page.getByRole("button", { name: /sleep/i })).toBeVisible({ timeout: 15000 });

        await page.goto("/contact");

        const beacons = await page.evaluate(() => JSON.parse(localStorage.getItem("beacons") ?? "[]"));
        expect(beacons).toEqual([["/api/page-view", "/blog"]]);
    });
});
