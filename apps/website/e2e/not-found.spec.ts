import { test, expect } from "./fixtures";
import { readWithoutGesture } from "./read-without-gesture";

const missingPage = "/this-page-does-not-exist";
const anyControl = /sound|play|pause|music/i;

test.describe("404 page", () => {
    test.beforeEach(async ({ page }) => {
        // A visitor who already answered the consent banner never sees it, which keeps it off the page without a
        // click that would race its appearance after hydration.
        await page.addInitScript(() => {
            localStorage.setItem("fabrizioduroni_cookieConsent", "accepted");
        });
    });

    test("answers 404 and keeps its pills", async ({ page }) => {
        const response = await page.goto(missingPage);

        expect(response?.status()).toBe(404);
        await expect(page.getByRole("heading", { name: "404" })).toBeVisible();
        await expect(page.getByRole("link", { name: "Stay asleep" })).toBeVisible();
        await expect(page.getByRole("link", { name: "Wake up!" })).toBeVisible();
    });

    test("plays the Matrix Background Music and no film track: its two files, once each, only after the first gesture", async ({
        page,
    }) => {
        const audioRequests: string[] = [];
        page.on("request", (request) => {
            if (request.url().includes("/media/audio/")) {
                audioRequests.push(new URL(request.url()).pathname);
            }
        });

        await page.goto(missingPage);
        await expect
            .poll(() => readWithoutGesture<number>(page, 'document.querySelectorAll("canvas").length'))
            .toBeGreaterThan(0);
        await page.waitForTimeout(1500);

        expect(await readWithoutGesture(page, "navigator.userActivation.hasBeenActive")).toBe(false);
        expect(audioRequests).toEqual([]);

        await page.mouse.click(10, 10);

        await expect.poll(() => audioRequests.length).toBeGreaterThan(0);
        await page.waitForTimeout(500);
        expect([...audioRequests].sort()).toEqual([
            "/media/audio/rain-sound-boom.mp3",
            "/media/audio/rain-sound-room.mp3",
        ]);
    });

    test("has no sound control at all, whatever the Sound Preference", async ({ page }) => {
        for (const preference of ["on", "off"]) {
            await page.addInitScript((value) => {
                localStorage.setItem("fabrizioduroni_sound", value);
            }, preference);
            await page.goto(missingPage);
            await expect(page.getByRole("heading", { name: "404" })).toBeVisible();
            // The rain's canvas is drawn only on the client, so once it is there the page has hydrated and a control
            // would already have rendered: a count of 0 before that would prove nothing.
            await expect(page.locator("canvas").first()).toBeAttached();

            await expect(page.getByRole("button", { name: anyControl })).toHaveCount(0);
        }
    });
});
