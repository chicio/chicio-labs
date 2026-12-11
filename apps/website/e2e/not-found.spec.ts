import { test, expect, type Page } from "./fixtures";

const missingPage = "/this-page-does-not-exist";
const trackPattern = /\/media\/audio\/the-matrix-404\.mp3/;

const acceptConsent = async (page: Page) => {
    const wakeUp = page.getByRole("button", { name: /wake up/i });

    if (await wakeUp.isVisible().catch(() => false)) {
        await wakeUp.click();
        await expect(wakeUp).toBeHidden();
    }
};

const chooseSound = async (page: Page, level: "off" | "effects" | "effects-and-music") => {
    await page.addInitScript((value) => {
        localStorage.setItem("fabrizioduroni_sound", value);
    }, level);
};

const trackRequests = (page: Page) => {
    const urls: string[] = [];
    page.on("request", (request) => {
        urls.push(request.url());
    });

    return urls;
};

test.describe("404 page music control", () => {
    test("the 404 page answers 404 and keeps its pills", async ({ page }) => {
        const response = await page.goto(missingPage);

        expect(response?.status()).toBe(404);
        await expect(page.getByRole("heading", { name: "404" })).toBeVisible();
    });

    test("at effects, nothing autoplays and the control offers to play", async ({ page }) => {
        await chooseSound(page, "effects");
        const requests = trackRequests(page);

        await page.goto(missingPage);
        await acceptConsent(page);

        await expect(page.getByRole("button", { name: "Play music" })).toBeVisible();
        expect(requests.filter((url) => trackPattern.test(url))).toHaveLength(0);
    });

    test("at off, nothing autoplays and the control offers to play", async ({ page }) => {
        await chooseSound(page, "off");
        const requests = trackRequests(page);

        await page.goto(missingPage);
        await acceptConsent(page);

        await expect(page.getByRole("button", { name: "Play music" })).toBeVisible();
        expect(requests.filter((url) => trackPattern.test(url))).toHaveLength(0);
    });

    test("pressing play asks for the track and leaves the Sound Preference alone", async ({ page }) => {
        await chooseSound(page, "effects");
        await page.goto(missingPage);
        await acceptConsent(page);

        const trackRequest = page.waitForRequest(trackPattern);
        await page.getByRole("button", { name: "Play music" }).click();
        await trackRequest;

        expect(await page.evaluate(() => localStorage.getItem("fabrizioduroni_sound"))).toBe("effects");
    });

    test("offline, there is no control, and it comes back online", async ({ page, context }) => {
        await chooseSound(page, "effects");
        await page.goto(missingPage);
        await acceptConsent(page);
        const control = page.getByRole("button", { name: /(play|pause) music/i });
        await expect(control).toBeVisible();

        await context.setOffline(true);
        await expect(control).toBeHidden();

        await context.setOffline(false);
        await expect(control).toBeVisible();
    });

    test("a page that exists has no music control", async ({ page }) => {
        await chooseSound(page, "effects");
        await page.goto("/");
        await acceptConsent(page);

        await expect(page.getByRole("button", { name: /(play|pause) music/i })).toHaveCount(0);
    });
});
