import { test, expect, type Page } from "./fixtures";

const acceptConsent = async (page: Page) => {
    const wakeUp = page.getByRole("button", { name: /wake up/i });

    if (await wakeUp.isVisible().catch(() => false)) {
        await wakeUp.click();
        await expect(wakeUp).toBeHidden();
    }
};

const bloomSwitch = (page: Page) => page.getByRole("switch", { name: "Toggle bloom" });

// The palette lists "Customize Matrix Rain" only where WebGPU is available, which a headless browser may lack, so the
// panel is opened with the event that item dispatches. The panel is a lazily loaded client chunk, so an event fired
// before it mounted is lost: retry until it shows (opening is idempotent).
const openPanel = async (page: Page) => {
    await expect(async () => {
        await page.evaluate(() => window.dispatchEvent(new Event("matrix-rain-panel-open")));
        await expect(bloomSwitch(page)).toBeVisible({ timeout: 2000 });
    }).toPass({ timeout: 20000 });
};

test.describe("Matrix Rain control panel", () => {
    test("has no sound or music control: the Sound Preference is the only one", async ({ page }) => {
        await page.goto("/");
        await acceptConsent(page);
        await openPanel(page);

        await expect(page.getByRole("switch", { name: /sound|music/i })).toHaveCount(0);
        await expect(page.getByText(/sound|music/i)).toHaveCount(0);
    });
});
