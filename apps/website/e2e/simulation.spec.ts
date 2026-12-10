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

const entryPanel = (page: Page) => page.getByRole("group", { name: "load videogames simulation" });

const startYes = (page: Page) => page.getByRole("button", { name: "Y, start the simulation" });

const startNo = (page: Page) => page.getByRole("button", { name: "n, not now" });

const soundYes = (page: Page) => page.getByRole("button", { name: "Y, play sound and music" });

const soundNo = (page: Page) => page.getByRole("button", { name: "n, stay silent" });

/** The sound question while it is being asked: its own buttons are on screen, its echo in the log is not it. */
const soundQuestion = (page: Page) => soundYes(page);

const locationBar = (page: Page) => page.getByLabel("Location");

const path = (page: Page) => locationBar(page).getByRole("listitem");

const mainMenu = (page: Page) => page.getByRole("listbox", { name: "Main menu" });

/**
 * The panel is a hydrated client component: a click before hydration is lost, so retry until it has answered, either
 * with the sound question (no Sound Preference yet) or with the Simulation itself.
 */
const answerYes = async (page: Page) => {
    await expect(async () => {
        if (!(await soundQuestion(page).isVisible()) && !(await simulation(page).isVisible())) {
            await startYes(page).click({ timeout: 2000 });
        }
        await expect(soundQuestion(page).or(simulation(page))).toBeVisible({ timeout: 2000 });
    }).toPass({ timeout: 20000 });
};

const enter = async (page: Page) => {
    await answerYes(page);

    if (await soundQuestion(page).isVisible()) {
        await soundNo(page).click();
    }

    await expect(simulation(page)).toBeVisible();
};

const landingStat = (page: Page, label: string) =>
    page
        .locator("div.grid-cols-2")
        .first()
        .getByText(label, { exact: true })
        .locator("xpath=preceding-sibling::span")
        .textContent();

const counterRow = (page: Page, label: string) =>
    page
        .getByLabel("Collection")
        .getByText(label, { exact: true })
        .locator("xpath=following-sibling::span")
        .textContent();

test.describe("Final Fantasy VII Simulation", () => {
    test.beforeEach(async ({ page }) => {
        await page.addInitScript(() => {
            localStorage.setItem("fabrizioduroni_motion", "off");
        });
    });

    test("is entered from the landing panel and walks a Console's Items to a Game's Status and its page", async ({
        page,
    }) => {
        await page.goto("/videogames");
        await acceptConsent(page);

        await answerYes(page);
        await expect(soundQuestion(page)).toBeVisible();
        await expect(soundYes(page)).toBeFocused();

        await soundNo(page).click();

        await expect(simulation(page)).toBeVisible();
        await expect(page).toHaveURL("/videogames");
        await expect(mainMenu(page)).toBeVisible();
        await expect(page.getByRole("option", { name: "Consoles" })).toBeFocused();
        await expect(path(page)).toHaveText(["Videogames"]);
        await expect(page.getByRole("button", { name: "Back" })).toHaveCount(0);

        await page
            .getByRole("listbox", { name: "Consoles" })
            .getByRole("option", { name: /^PlayStation 1/ })
            .click();

        await expect(page.getByRole("listbox", { name: "PlayStation 1 items" })).toBeVisible();
        await expect(path(page)).toHaveText(["Videogames", "PlayStation 1"]);
        await expect(page.getByLabel("Game facts")).toHaveCount(0);

        await page.getByRole("option", { name: /^Final Fantasy VII\s?1997$/ }).click();

        await expect(page.getByLabel("Final Fantasy VII status")).toContainText("SquareSoft");
        await expect(path(page)).toHaveText(["Videogames", "PlayStation 1", "Final Fantasy VII"]);

        await page.getByRole("option", { name: "Open page" }).click();

        await expect(page).toHaveURL(finalFantasyVii);
        await expect(page.getByRole("heading", { name: "Final Fantasy VII", level: 1 })).toBeVisible();
        await expect(simulation(page)).toBeHidden();
    });

    test("chooses a Console with the keyboard: Consoles moves the cursor into the party, Escape brings it back", async ({
        page,
    }) => {
        await page.goto("/videogames");
        await acceptConsent(page);
        await enter(page);

        await page.getByRole("option", { name: "Consoles" }).press("Enter");

        await expect(page.getByRole("listbox", { name: "Consoles" }).getByRole("option").first()).toBeFocused();
        await expect(mainMenu(page)).toBeVisible();

        await page.keyboard.press("Escape");

        await expect(page.getByRole("option", { name: "Consoles" })).toBeFocused();
        await expect(mainMenu(page)).toBeVisible();
        await expect(simulation(page)).toBeVisible();

        await page.getByRole("option", { name: "Consoles" }).press("Enter");
        await page.keyboard.press("Enter");

        await expect(page.getByRole("listbox", { name: /items$/ })).toBeVisible();
        await expect(path(page)).toHaveCount(2);
    });

    test("shows no Final Fantasy term on the Console cards, and says what each number is", async ({ page }) => {
        await page.goto("/videogames");
        await acceptConsent(page);
        await enter(page);

        const consoles = page.getByRole("listbox", { name: "Consoles" });
        const card = consoles.getByRole("option", { name: /^PlayStation 1/ });

        await expect(card).toContainText("Gen");
        await expect(card).toContainText("Games");
        await expect(card).toContainText("Bits");
        await expect(card).toContainText("Since");
        await expect(consoles).not.toContainText(/\bLV\b|\bHP\b|\bMP\b|next level|Limit/);
        await expect(page.getByLabel("Time")).toHaveCount(0);
        await expect(page.getByLabel("Gil")).toHaveCount(0);
    });

    test("navigates with the location bar: its parts return to a screen, and Back goes up one", async ({ page }) => {
        await page.goto("/videogames");
        await acceptConsent(page);
        await enter(page);

        await page.getByRole("option", { name: "Items" }).click();
        await expect(path(page)).toHaveText(["Videogames", "Items"]);
        await page.getByRole("option", { name: /^Final Fantasy VII\s?1997$/ }).click();
        await expect(path(page)).toHaveText(["Videogames", "Items", "Final Fantasy VII"]);
        await expect(locationBar(page).getByText("Final Fantasy VII")).toHaveAttribute("aria-current", "page");

        await page.getByRole("button", { name: "Back" }).click();
        await expect(path(page)).toHaveText(["Videogames", "Items"]);

        await page.getByRole("option", { name: /^Final Fantasy VII\s?1997$/ }).click();
        await locationBar(page).getByRole("link", { name: "Videogames" }).click();

        await expect(mainMenu(page)).toBeVisible();
        await expect(path(page)).toHaveText(["Videogames"]);
        await expect(simulation(page)).toBeVisible();
    });

    test("leaves on browser Back from inside a screen and puts the focus back on the entry panel", async ({ page }) => {
        await page.goto("/videogames");
        await acceptConsent(page);
        await enter(page);
        await page.getByRole("option", { name: "Materia" }).click();
        await expect(page.getByRole("listbox", { name: "Materia" })).toBeVisible();

        await page.goBack();

        await expect(simulation(page)).toBeHidden();
        await expect(page).toHaveURL("/videogames");
        await expect(startYes(page)).toBeFocused();
    });

    test("leaves on Escape from the Main menu without leaving a history entry behind", async ({ page }) => {
        await page.goto("/");
        await page.goto("/videogames");
        await acceptConsent(page);
        await enter(page);

        await page.keyboard.press("Escape");

        await expect(simulation(page)).toBeHidden();
        await expect(startYes(page)).toBeFocused();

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

        await expect(mainMenu(page)).toBeVisible();
        await expect(simulation(page)).toBeVisible();
    });

    test("asks about sound once: the choice is kept and the prompt does not come back", async ({ page }) => {
        await page.goto("/videogames");
        await acceptConsent(page);
        await enter(page);
        await expect.poll(() => page.evaluate(() => localStorage.getItem("fabrizioduroni_sound"))).toBe("off");

        await page.keyboard.press("Escape");
        await expect(simulation(page)).toBeHidden();
        await startYes(page).click();

        await expect(simulation(page)).toBeVisible();
        await expect(soundQuestion(page)).toBeHidden();
    });

    test("opens on the Status of Final Fantasy VII from its own page, with its path", async ({ page }) => {
        await page.goto(finalFantasyVii);
        await acceptConsent(page);
        await expect(entryPanel(page)).toContainText("See this Game in a Final Fantasy VII menu");
        await enter(page);

        await expect(page.getByLabel("Final Fantasy VII status")).toBeVisible();
        await expect(page.getByRole("option", { name: "Open page" })).toBeFocused();
        await expect(path(page)).toHaveText(["Videogames", "Final Fantasy VII"]);

        await page.keyboard.press("Escape");

        await expect(mainMenu(page)).toBeVisible();
    });

    test("counts the same four numbers in its Counter as the landing page's stat cards", async ({ page }) => {
        await page.goto("/videogames");
        await acceptConsent(page);
        const landing: Record<string, string | null> = {};

        for (const label of ["Consoles", "Games", "Generations", "Years"]) {
            landing[label] = await landingStat(page, label);
        }

        await enter(page);

        for (const label of ["Consoles", "Games", "Generations", "Years"]) {
            expect(await counterRow(page, label)).toBe(landing[label]);
        }
    });

    test("has an entry terminal as wide as the stat cards above it: a command, a caption and a question", async ({
        page,
    }) => {
        await page.goto("/videogames");
        await acceptConsent(page);

        const grid = await page.locator("div.grid-cols-2").first().boundingBox();
        const panel = await entryPanel(page).boundingBox();

        expect(Math.abs(panel!.width - grid!.width)).toBeLessThanOrEqual(2);
        await expect(entryPanel(page)).toContainText("> load videogames simulation");
        await expect(entryPanel(page)).toContainText("Browse the collection as a Final Fantasy VII menu");
        await expect(entryPanel(page)).toContainText("start simulation? [Y/n]");
        await expect(entryPanel(page)).not.toContainText("final_fantasy_vii");
    });

    test("prints that nothing was loaded on n, opens nothing and asks again", async ({ page }) => {
        await page.goto("/videogames");
        await acceptConsent(page);

        await expect(async () => {
            await startNo(page).click({ timeout: 2000 });
            await expect(entryPanel(page)).toContainText("simulation not loaded.", { timeout: 2000 });
        }).toPass({ timeout: 20000 });

        await expect(entryPanel(page)).toContainText("start simulation? [Y/n] n");
        await expect(startYes(page)).toBeEnabled();
        await expect(simulation(page)).toBeHidden();
        await expect.poll(() => page.evaluate(() => localStorage.getItem("fabrizioduroni_sound"))).toBeNull();
    });

    test("answers to the keyboard: N declines, Y starts and Esc backs out of the sound question", async ({ page }) => {
        await page.goto("/videogames");
        await acceptConsent(page);

        await expect(async () => {
            await startYes(page).focus();
            await page.keyboard.press("n");
            await expect(entryPanel(page)).toContainText("simulation not loaded.", { timeout: 2000 });
        }).toPass({ timeout: 20000 });

        await startYes(page).focus();
        await page.keyboard.press("y");
        await expect(soundQuestion(page)).toBeVisible();

        await page.keyboard.press("Escape");

        await expect(soundQuestion(page)).toBeHidden();
        await expect(startYes(page)).toBeFocused();
        await expect(simulation(page)).toBeHidden();
        await expect.poll(() => page.evaluate(() => localStorage.getItem("fabrizioduroni_sound"))).toBeNull();

        await page.keyboard.press("y");
        await page.keyboard.press("y");

        await expect(simulation(page)).toBeVisible();
        await expect.poll(() => page.evaluate(() => localStorage.getItem("fabrizioduroni_sound"))).not.toBeNull();
    });

    test("asks the sound question on yes and opens the Main menu once it is answered", async ({ page }) => {
        await page.goto("/videogames");
        await acceptConsent(page);

        await answerYes(page);

        await expect(entryPanel(page)).toContainText("start simulation? [Y/n] y");
        await expect(simulation(page)).toBeHidden();

        await soundYes(page).click();

        await expect(simulation(page)).toBeVisible();
        await expect(mainMenu(page)).toBeVisible();
        await expect.poll(() => page.evaluate(() => localStorage.getItem("fabrizioduroni_sound"))).not.toBeNull();
    });

    test("opens straight away on yes when the Sound Preference is already chosen", async ({ page }) => {
        await page.addInitScript(() => {
            localStorage.setItem("fabrizioduroni_sound", "off");
        });
        await page.goto("/videogames");
        await acceptConsent(page);

        await answerYes(page);

        await expect(simulation(page)).toBeVisible();
        await expect(soundQuestion(page)).toHaveCount(0);
        await expect(mainMenu(page)).toBeVisible();
    });

    test("shows no Game facts window on Items, and a cover beside the list that follows the highlight", async ({
        page,
    }) => {
        await page.goto("/videogames");
        await acceptConsent(page);
        await enter(page);

        await page.getByRole("option", { name: "Items" }).click();
        await expect(path(page)).toHaveText(["Videogames", "Items"]);
        await expect(page.getByLabel("Game facts")).toHaveCount(0);

        const cover = page.locator(".simulation-screen img:visible").first();

        await expect(cover).toBeVisible();
        const first = await cover.getAttribute("src");

        await page.keyboard.press("ArrowDown");

        await expect(cover).not.toHaveAttribute("src", first!);
    });

    test("draws a centred 4:3 screen on a desktop, whatever the viewport", async ({ page }) => {
        await page.goto("/videogames");
        await acceptConsent(page);
        await enter(page);

        for (const viewport of [
            { width: 1280, height: 720 },
            { width: 1920, height: 1080 },
            { width: 2560, height: 1440 },
        ]) {
            await page.setViewportSize(viewport);
            const frame = page.locator(".simulation-frame");

            await expect(async () => {
                const box = await frame.boundingBox();

                expect(Math.abs(box!.width / box!.height - 4 / 3)).toBeLessThan(0.02);
                expect(box!.width).toBeLessThanOrEqual(viewport.width);
                expect(box!.height).toBeLessThanOrEqual(viewport.height);
                expect(Math.abs(box!.x * 2 + box!.width - viewport.width)).toBeLessThanOrEqual(2);
                expect(Math.abs(box!.y * 2 + box!.height - viewport.height)).toBeLessThanOrEqual(2);
            }).toPass({ timeout: 5000 });

            const overflow = await page
                .locator(".simulation-stage")
                .evaluate(
                    (stage) => stage.scrollWidth > stage.clientWidth + 1 || stage.scrollHeight > stage.clientHeight + 1,
                );

            expect(overflow).toBe(false);
        }
    });

    test("fills the whole screen with the Simulation on a phone, stacked", async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.goto("/videogames");
        await acceptConsent(page);
        await enter(page);

        const box = await page.locator(".simulation-frame").boundingBox();

        expect(box!.width).toBe(390);
        expect(box!.height).toBe(844);
        await expect(page.getByRole("button", { name: "Cancel" })).toHaveCount(0);

        await page.getByRole("option", { name: "Config" }).click();

        await expect(page.getByRole("button", { name: "Back" })).toBeVisible();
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
