import { test, expect, type Page } from "./fixtures";

const missingPage = "/this-page-does-not-exist";
const anyControl = /(play|pause) rain sound/i;

const chooseSound = async (page: Page, level: "off" | "effects" | "effects-and-music") => {
    await page.addInitScript((value) => {
        localStorage.setItem("fabrizioduroni_sound", value);
    }, level);
};

const storedValue = (page: Page, key: string) => page.evaluate((name) => localStorage.getItem(name), key);

test.describe("404 page rain sound control", () => {
    test.beforeEach(async ({ page }) => {
        // The consent banner covers the control on a 720px viewport, and it appears only after hydration, so a
        // click on its button right after goto races it. A visitor who already answered never sees it.
        await page.addInitScript(() => {
            localStorage.setItem("fabrizioduroni_cookieConsent", "accepted");
        });
    });

    test("the 404 page answers 404 and keeps its pills", async ({ page }) => {
        const response = await page.goto(missingPage);

        expect(response?.status()).toBe(404);
        await expect(page.getByRole("heading", { name: "404" })).toBeVisible();
    });

    test("the 404 downloads no audio file at all: the rain sound is generated", async ({ page }) => {
        const audioRequests: string[] = [];
        page.on("request", (request) => {
            if (request.url().includes("/media/audio/")) {
                audioRequests.push(request.url());
            }
        });
        await chooseSound(page, "effects");

        await page.goto(missingPage);
        await page.getByRole("button", { name: "Play rain sound" }).click();
        await expect(page.getByRole("button", { name: "Pause rain sound" })).toBeVisible();

        expect(audioRequests).toHaveLength(0);
    });

    test("at effects, nothing starts on its own and the control offers to play", async ({ page }) => {
        await chooseSound(page, "effects");

        await page.goto(missingPage);

        await expect(page.getByRole("button", { name: "Play rain sound" })).toBeVisible();
        await expect(page.getByRole("button", { name: "Pause rain sound" })).toHaveCount(0);
    });

    test("at off, nothing starts on its own and the control offers to play", async ({ page }) => {
        await chooseSound(page, "off");

        await page.goto(missingPage);

        await expect(page.getByRole("button", { name: "Play rain sound" })).toBeVisible();
    });

    test("pressing play plays it, and leaves the Sound Preference and the switch alone", async ({ page }) => {
        await chooseSound(page, "effects");
        await page.goto(missingPage);

        await page.getByRole("button", { name: "Play rain sound" }).click();

        await expect(page.getByRole("button", { name: "Pause rain sound" })).toBeVisible();
        expect(await storedValue(page, "fabrizioduroni_sound")).toBe("effects");
        expect(await storedValue(page, "fabrizioduroni_rain-sound")).toBeNull();
    });

    test("pausing keeps a Play control, which plays it again", async ({ page }) => {
        await chooseSound(page, "effects");
        await page.goto(missingPage);
        await page.getByRole("button", { name: "Play rain sound" }).click();

        await page.getByRole("button", { name: "Pause rain sound" }).click();
        await expect(page.getByRole("button", { name: "Play rain sound" })).toBeVisible();

        await page.getByRole("button", { name: "Play rain sound" }).click();
        await expect(page.getByRole("button", { name: "Pause rain sound" })).toBeVisible();
    });

    test("at effects and music it has a control, to pause it or to start it once the browser allows", async ({
        page,
    }) => {
        await chooseSound(page, "effects-and-music");

        await page.goto(missingPage);

        await expect(page.getByRole("button", { name: anyControl })).toBeVisible();
        expect(await storedValue(page, "fabrizioduroni_rain-sound")).toBeNull();
    });

    test("with the rain not falling (motion off) there is no control", async ({ page }) => {
        await page.addInitScript(() => {
            localStorage.setItem("fabrizioduroni_motion", "off");
        });
        await chooseSound(page, "effects");

        await page.goto(missingPage);
        await expect(page.getByRole("heading", { name: "404" })).toBeVisible();
        // The rain's canvas is drawn only on the client, so once it is there the page has hydrated and a control
        // would already have rendered: a count of 0 before that would prove nothing.
        await expect(page.locator("canvas").first()).toBeAttached();

        await expect(page.getByRole("button", { name: anyControl })).toHaveCount(0);
    });

    test("a page that exists has no rain sound control", async ({ page }) => {
        await chooseSound(page, "effects");
        await page.goto("/");

        await expect(page.getByRole("button", { name: anyControl })).toHaveCount(0);
    });
});
