import { test, expect, type Page } from "./fixtures";

const acceptConsent = async (page: Page) => {
    const wakeUp = page.getByRole("button", { name: /wake up/i });

    if (await wakeUp.isVisible().catch(() => false)) {
        await wakeUp.click();
        await expect(wakeUp).toBeHidden();
    }
};

const rainSoundSwitch = (page: Page) => page.getByRole("switch", { name: "Toggle rain sound" });

// The palette lists "Customize Matrix Rain" only where WebGPU is available, which a headless browser may lack, so the
// panel is opened with the event that item dispatches. The panel is a lazily loaded client chunk, so an event fired
// before it mounted is lost: retry until it shows (opening is idempotent).
const openPanel = async (page: Page) => {
    await expect(async () => {
        await page.evaluate(() => window.dispatchEvent(new Event("matrix-rain-panel-open")));
        await expect(rainSoundSwitch(page)).toBeVisible({ timeout: 2000 });
    }).toPass({ timeout: 20000 });
};

test.describe("Matrix Rain control panel: rain sound", () => {
    test("offers a Rain sound (experimental) switch, off by default", async ({ page }) => {
        await page.goto("/");
        await acceptConsent(page);
        await openPanel(page);

        await expect(page.getByText("Rain sound (experimental)")).toBeVisible();
        await expect(rainSoundSwitch(page)).toHaveAttribute("aria-checked", "false");
    });

    test("toggles on and off", async ({ page }) => {
        await page.goto("/");
        await acceptConsent(page);
        await openPanel(page);

        await rainSoundSwitch(page).click();
        await expect(rainSoundSwitch(page)).toHaveAttribute("aria-checked", "true");

        await rainSoundSwitch(page).click();
        await expect(rainSoundSwitch(page)).toHaveAttribute("aria-checked", "false");
    });

    test("stays on across a reload", async ({ page }) => {
        await page.goto("/");
        await acceptConsent(page);
        await openPanel(page);
        await rainSoundSwitch(page).click();
        await expect(rainSoundSwitch(page)).toHaveAttribute("aria-checked", "true");

        await page.reload();
        await openPanel(page);

        await expect(rainSoundSwitch(page)).toHaveAttribute("aria-checked", "true");
    });

    test("keeps the switch apart from the Matrix Rain settings", async ({ page }) => {
        await page.goto("/");
        await acceptConsent(page);
        await openPanel(page);
        const settingsBefore = await page.evaluate(() => JSON.stringify(Object.entries(localStorage).sort()));

        await rainSoundSwitch(page).click();
        await expect(rainSoundSwitch(page)).toHaveAttribute("aria-checked", "true");

        const keyChanges = await page.evaluate((before) => {
            const after = Object.fromEntries(Object.entries(localStorage));
            const previous = Object.fromEntries(JSON.parse(before) as [string, string][]);

            return Object.keys(after).filter((key) => previous[key] !== after[key]);
        }, settingsBefore);

        expect(keyChanges).toEqual(["fabrizioduroni_rain-sound"]);
    });
});
