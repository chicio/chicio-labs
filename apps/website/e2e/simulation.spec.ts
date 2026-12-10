import { test, expect, type Page } from "./fixtures";

const finalFantasyVii = "/videogames/console/playstation1/game/final-fantasy-7";

const acceptConsent = async (page: Page) => {
    const wakeUp = page.getByRole("button", { name: /wake up/i });

    if (await wakeUp.isVisible().catch(() => false)) {
        await wakeUp.click();
        await expect(wakeUp).toBeHidden();
    }
};

const simulation = (page: Page) => page.getByRole("dialog", { name: "Final Fantasy VII" });

const prompt = (page: Page) => page.getByRole("dialog", { name: "Load Final Fantasy VII" });

const entryControl = (page: Page) => page.getByRole("button", { name: /Load simulation/ });

/** The control is a hydrated client component: a click before hydration is lost, so retry until the Threshold shows. */
const loadSimulation = async (page: Page) => {
    await expect(async () => {
        if (!(await prompt(page).isVisible()) && !(await simulation(page).isVisible())) {
            await entryControl(page).click({ timeout: 2000 });
        }
        await expect(prompt(page).or(simulation(page))).toBeVisible({ timeout: 2000 });
    }).toPass({ timeout: 20000 });
};

const enter = async (page: Page) => {
    await loadSimulation(page);

    if (await prompt(page).isVisible()) {
        await page.getByRole("button", { name: "n, stay silent" }).click();
    }

    await expect(simulation(page)).toBeVisible();
};

test.describe("Final Fantasy VII Simulation", () => {
    test.beforeEach(async ({ page }) => {
        await page.addInitScript(() => {
            localStorage.setItem("fabrizioduroni_motion", "off");
        });
    });

    test("is entered from the Videogames page and walks Consoles, Items and Status to the Game's page", async ({
        page,
    }) => {
        await page.goto("/videogames");
        await acceptConsent(page);

        await loadSimulation(page);
        await expect(prompt(page)).toContainText("sound? [Y/n]");
        await expect(prompt(page)).toBeFocused();

        await page.getByRole("button", { name: "n, stay silent" }).click();

        await expect(simulation(page)).toBeVisible();
        await expect(page).toHaveURL("/videogames");
        await expect(page.getByRole("listbox", { name: "Main menu" })).toBeVisible();
        await expect(page.getByRole("option", { name: "Consoles" })).toBeFocused();
        await expect(page.getByLabel("Party")).toContainText("PlayStation 1");

        await page.getByRole("option", { name: "Consoles" }).click();
        await page.getByRole("option", { name: /^PlayStation 1/ }).click();
        await page.getByRole("option", { name: /^Final Fantasy VII\s?1997$/ }).click();

        await expect(page.getByLabel("Final Fantasy VII status")).toContainText("SquareSoft");

        await page.getByRole("option", { name: "Open page" }).click();

        await expect(page).toHaveURL(finalFantasyVii);
        await expect(page.getByRole("heading", { name: "Final Fantasy VII", level: 1 })).toBeVisible();
        await expect(simulation(page)).toBeHidden();
    });

    test("leaves on browser Back from inside a screen and puts the focus back on the entry control", async ({
        page,
    }) => {
        await page.goto("/videogames");
        await acceptConsent(page);
        await enter(page);
        await page.getByRole("option", { name: "Materia" }).click();
        await expect(page.getByRole("listbox", { name: "Materia" })).toBeVisible();

        await page.goBack();

        await expect(simulation(page)).toBeHidden();
        await expect(page).toHaveURL("/videogames");
        await expect(entryControl(page)).toBeFocused();
    });

    test("leaves on Escape from the Main menu without leaving a history entry behind", async ({ page }) => {
        await page.goto("/");
        await page.goto("/videogames");
        await acceptConsent(page);
        await enter(page);

        await page.keyboard.press("Escape");

        await expect(simulation(page)).toBeHidden();
        await expect(entryControl(page)).toBeFocused();

        await page.goBack();

        await expect(page).toHaveURL("/");
    });

    test("goes back one screen on Escape, and one screen deep is not the end", async ({ page }) => {
        await page.goto("/videogames");
        await acceptConsent(page);
        await enter(page);

        await page.getByRole("option", { name: "Config" }).click();
        await expect(page.getByRole("radio", { name: "Mako" })).toBeChecked();
        await page.keyboard.press("Escape");

        await expect(page.getByRole("listbox", { name: "Main menu" })).toBeVisible();
        await expect(simulation(page)).toBeVisible();
    });

    test("asks about sound once: the choice is kept and the prompt does not come back", async ({ page }) => {
        await page.goto("/videogames");
        await acceptConsent(page);
        await enter(page);
        await expect.poll(() => page.evaluate(() => localStorage.getItem("fabrizioduroni_sound"))).toBe("off");

        await page.keyboard.press("Escape");
        await expect(simulation(page)).toBeHidden();
        await entryControl(page).click();

        await expect(simulation(page)).toBeVisible();
        await expect(prompt(page)).toBeHidden();
    });

    test("opens on the Status of Final Fantasy VII from its own page", async ({ page }) => {
        await page.goto(finalFantasyVii);
        await acceptConsent(page);
        await enter(page);

        await expect(page.getByLabel("Final Fantasy VII status")).toBeVisible();
        await expect(page.getByRole("option", { name: "Open page" })).toBeFocused();

        await page.keyboard.press("Escape");

        await expect(page.getByRole("listbox", { name: "Main menu" })).toBeVisible();
    });

    test("is not reachable from the command palette", async ({ page }) => {
        await page.goto("/videogames");
        await acceptConsent(page);

        const trigger = page.getByRole("button", { name: "Open command palette" });
        // The trigger dispatches an open event that sets the palette open (idempotent), so retrying rides out the
        // post-hydration timing window.
        await expect(async () => {
            await trigger.click();
            await expect(page.getByRole("combobox")).toBeVisible({ timeout: 2000 });
        }).toPass({ timeout: 20000 });
        await expect(page.getByRole("option", { name: /simulation/i })).toHaveCount(0);
    });
});
