import { test, expect, type Locator, type Page } from "./fixtures";

const finalFantasyVii = "/videogames/console/playstation1/game/final-fantasy-7";

const acceptConsent = async (page: Page) => {
    const wakeUp = page.getByRole("button", { name: /wake up/i });

    if (await wakeUp.isVisible().catch(() => false)) {
        await wakeUp.click();
        await expect(wakeUp).toBeHidden();
    }
};

const simulation = (page: Page) => page.getByRole("dialog", { name: "Final Fantasy VII" });

const entryButton = (page: Page) => page.getByRole("button", { name: /load videogames simulation/ });

const soundYes = (page: Page) => page.getByRole("button", { name: "Y, play sound" });

const soundNo = (page: Page) => page.getByRole("button", { name: "n, stay silent" });

/** The sound question while it is being asked: its own buttons are on screen, its echo in the log is not it. */
const soundQuestion = (page: Page) => soundYes(page);

const locationBar = (page: Page) => page.getByLabel("Location");

const locationTitle = (page: Page) => locationBar(page).locator(".simulation-title");

const menu = (page: Page) => page.getByRole("listbox", { name: "Main menu" });

const party = (page: Page) => page.getByRole("listbox", { name: "Consoles" });

const command = (page: Page, name: string) => menu(page).getByRole("option", { name });

const sound = (page: Page) => page.evaluate(() => localStorage.getItem("fabrizioduroni_sound"));

/**
 * The panel is a hydrated client component: a click before hydration is lost, so retry until it has answered, either
 * with the sound question (no Sound Preference yet) or with the Simulation itself.
 */
const start = async (page: Page) => {
    await expect(async () => {
        if (!(await soundQuestion(page).isVisible()) && !(await simulation(page).isVisible())) {
            await entryButton(page).click({ timeout: 2000 });
        }
        await expect(soundQuestion(page).or(simulation(page))).toBeVisible({ timeout: 2000 });
    }).toPass({ timeout: 20000 });
};

const enter = async (page: Page) => {
    await start(page);

    if (await soundQuestion(page).isVisible()) {
        await soundNo(page).click();
    }

    await expect(simulation(page)).toBeVisible();
};

/**
 * The hands that are on screen anywhere in the Simulation: materia-ui draws one as the opacity of a pseudo-element
 * (list items, buttons and switches) or of the checked radio's indicator.
 */
const visibleHands = (page: Page) =>
    page.locator(".simulation-root").evaluate((root) => {
        const pseudoHands = [...root.querySelectorAll(".mako-list-item, .mako-button, .mako-switch")].filter(
            (element) => getComputedStyle(element, "::before").opacity === "1",
        );
        const radioHands = [...root.querySelectorAll(".mako-radio-indicator")].filter(
            (element) => getComputedStyle(element).opacity === "1",
        );

        return pseudoHands.length + radioHands.length;
    });

const boxOf = async (locator: Locator) => {
    const box = await locator.boundingBox();

    if (!box) {
        throw new Error("the element has no box");
    }

    return box;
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

/** Walks a list taller than its window with the arrow keys, down then back up, and checks every option is in view. */
const walkInView = async (page: Page, options: Locator, listWindow: Locator) => {
    await expect(options.first()).toBeFocused();
    const count = await options.count();

    expect(await listWindow.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeGreaterThan(0);

    const inside = async (option: Locator) => {
        const [optionBox, windowBox] = [await boxOf(option), await boxOf(listWindow)];

        return (
            optionBox.y >= windowBox.y - 0.5 && optionBox.y + optionBox.height <= windowBox.y + windowBox.height + 0.5
        );
    };
    const documentScroll = () => page.evaluate(() => window.scrollY);
    const documentScrollBefore = await documentScroll();

    expect(await inside(options.first())).toBe(true);

    for (let step = 1; step < count; step += 1) {
        await page.keyboard.press("ArrowDown");
        await expect(options.nth(step)).toBeFocused();
        expect(await inside(options.nth(step))).toBe(true);
    }

    expect(await listWindow.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);

    for (let step = count - 2; step >= 0; step -= 1) {
        await page.keyboard.press("ArrowUp");
        await expect(options.nth(step)).toBeFocused();
        expect(await inside(options.nth(step))).toBe(true);
    }

    expect(await listWindow.evaluate((el) => el.scrollTop)).toBe(0);
    expect(await documentScroll()).toBe(documentScrollBefore);
};

test.describe("Final Fantasy VII Simulation", () => {
    test.beforeEach(async ({ page }) => {
        await page.addInitScript(() => {
            localStorage.setItem("fabrizioduroni_motion", "off");
        });
        // The Prelude starts as the way in finishes, and a Y answer ends its test right there. The tracks are not in
        // the repository, so that request would reach the server's not-found page and be abandoned with the context.
        // No spec here is about audio: refusing it at the network lets every Y journey end with nothing in flight,
        // as the n journeys do.
        await page.route("**/media/audio/**", (route) => route.abort());
    });

    test("is entered from the landing panel and walks a Console's Games to a Game's Status and its page", async ({
        page,
    }) => {
        await page.goto("/videogames");
        await acceptConsent(page);

        await start(page);
        await expect(soundQuestion(page)).toBeVisible();
        await expect(soundYes(page)).toBeFocused();

        await soundNo(page).click();

        await expect(simulation(page)).toBeVisible();
        await expect(page).toHaveURL("/videogames");
        await expect(menu(page)).toBeVisible();
        await expect(party(page)).toBeVisible();
        await expect(page.getByRole("option", { name: "Consoles" })).toBeFocused();
        await expect(locationTitle(page)).toHaveText("Videogames");
        await expect(page.getByRole("button", { name: "Back" })).toHaveCount(0);

        await party(page)
            .getByRole("option", { name: /^PlayStation 1/ })
            .click();

        await expect(page.getByRole("listbox", { name: "PlayStation 1 games" })).toBeVisible();
        await expect(locationTitle(page)).toHaveText("Games");
        await expect(page.getByLabel("Game facts")).toHaveCount(0);

        await page.getByRole("option", { name: /^Final Fantasy VII\s?1997$/ }).click();

        await expect(page.getByLabel("Final Fantasy VII status")).toContainText("SquareSoft");
        await expect(locationTitle(page)).toHaveText("Status");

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

        await expect(party(page).getByRole("option").first()).toBeFocused();
        await expect(menu(page)).toBeVisible();

        await page.keyboard.press("Escape");

        await expect(page.getByRole("option", { name: "Consoles" })).toBeFocused();
        await expect(simulation(page)).toBeVisible();

        await page.getByRole("option", { name: "Consoles" }).press("Enter");
        await page.keyboard.press("Enter");

        await expect(page.getByRole("listbox", { name: /games$/ })).toBeVisible();
        await expect(locationTitle(page)).toHaveText("Games");
    });

    test("shows no Final Fantasy term on the Console cards, and says what each number is", async ({ page }) => {
        await page.goto("/videogames");
        await acceptConsent(page);
        await enter(page);

        const card = party(page).getByRole("option", { name: /^PlayStation 1/ });

        await expect(card).toContainText("Gen");
        await expect(card).toContainText("Games");
        await expect(card).toContainText("Bits");
        await expect(card).toContainText("Since");
        await expect(party(page)).not.toContainText(/\bLV\b|\bHP\b|\bMP\b|next level|Limit/);
        await expect(page.getByLabel("Time")).toHaveCount(0);
        await expect(page.getByLabel("Gil")).toHaveCount(0);
    });

    test("draws every Games bar as a Limit bar, equally wide on every card, pulsing on the Console with the most Games", async ({
        page,
    }) => {
        await page.addInitScript(() => {
            localStorage.setItem("fabrizioduroni_motion", "on");
        });
        await page.goto("/videogames");
        await acceptConsent(page);
        await enter(page);

        const cards = party(page).getByRole("option");
        const count = await cards.count();
        const tracks = party(page).locator(".mako-gauge-track--boxed");

        expect(count).toBeGreaterThan(5);
        await expect(tracks).toHaveCount(count);
        await expect(party(page).locator(".mako-gauge-track--thin")).toHaveCount(0);
        await expect(party(page).getByRole("meter")).toHaveCount(0);

        const widths = await tracks.evaluateAll((elements) => elements.map((el) => el.getBoundingClientRect().width));

        for (const width of widths) {
            expect(Math.abs(width - widths[0])).toBeLessThanOrEqual(1);
        }

        const games = await cards.evaluateAll((elements) =>
            elements.map((el) => ({
                games: Number(el.querySelector(".simulation-console-fact:nth-of-type(3) .mako-num")?.textContent),
                pulsing: el.querySelector('.mako-gauge-fill--limit[data-full="true"]') !== null,
            })),
        );
        const most = Math.max(...games.map((card) => card.games));

        expect(games.some((card) => card.pulsing)).toBe(true);

        for (const card of games) {
            expect(card.pulsing).toBe(card.games === most);
        }
    });

    test("does not pulse any bar with the Motion Preference off", async ({ page }) => {
        await page.goto("/videogames");
        await acceptConsent(page);
        await enter(page);

        await expect(party(page).locator(".mako-gauge-track--boxed").first()).toBeVisible();
        await expect(party(page).locator('.mako-gauge-fill--limit[data-full="true"]')).toHaveCount(0);
    });

    test("keeps the menu on every screen, marks the current section and jumps in one choice", async ({ page }) => {
        await page.goto("/videogames");
        await acceptConsent(page);
        await enter(page);

        const current = () => menu(page).locator('[role="option"][aria-selected="true"]');

        await expect(current()).toHaveText(["Consoles"]);

        await command(page, "Games").click();
        await expect(locationTitle(page)).toHaveText("Games");
        await expect(menu(page)).toBeVisible();
        await expect(current()).toHaveText(["Games"]);

        await command(page, "Materia").click();
        await expect(locationTitle(page)).toHaveText("Materia");
        await expect(page.getByRole("listbox", { name: "Materia" })).toBeVisible();
        await expect(current()).toHaveText(["Materia"]);

        await page.getByRole("option", { name: "Final Fantasy VII", exact: true }).click();
        await expect(page.getByLabel("Final Fantasy VII status")).toBeVisible();
        await expect(current()).toHaveText(["Materia"]);

        await command(page, "Config").click();
        await expect(locationTitle(page)).toHaveText("Config");
        await expect(page.getByRole("radio", { name: "Mako" })).toBeChecked();
        await expect(current()).toHaveText(["Config"]);

        await command(page, "Consoles").click();
        await expect(locationTitle(page)).toHaveText("Videogames");
        await expect(party(page).getByRole("option").first()).toBeFocused();
        await expect(current()).toHaveText(["Consoles"]);

        await command(page, "Quit").click();
        await expect(simulation(page)).toBeHidden();
    });

    test("jumps from a Console's Games back to the Main menu on that Console's card, and Games from a Status to the list", async ({
        page,
    }) => {
        await page.goto("/videogames");
        await acceptConsent(page);
        await enter(page);

        await party(page)
            .getByRole("option", { name: /^PlayStation 1/ })
            .click();
        await expect(page.getByRole("listbox", { name: "PlayStation 1 games" })).toBeVisible();
        await expect(menu(page).locator('[role="option"][aria-selected="true"]')).toHaveText(["Consoles"]);

        await command(page, "Consoles").click();

        await expect(locationTitle(page)).toHaveText("Videogames");
        await expect(party(page).getByRole("option", { name: /^PlayStation 1/ })).toBeFocused();

        await command(page, "Games").click();
        await page.getByRole("option", { name: /^Final Fantasy VII\s?1997$/ }).click();
        await expect(page.getByLabel("Final Fantasy VII status")).toBeVisible();

        await command(page, "Games").click();

        await expect(locationTitle(page)).toHaveText("Games");
        await expect(page.getByRole("listbox", { name: "Games" })).toBeVisible();
    });

    test("puts the menu and its Counter exactly where the Main menu has them, on every screen", async ({ page }) => {
        await page.goto("/videogames");
        await acceptConsent(page);
        await enter(page);

        const places = async () => ({
            menu: await boxOf(menu(page)),
            counter: await boxOf(page.getByLabel("Collection")),
        });
        const main = await places();

        for (const name of ["Games", "Materia", "Config"]) {
            await command(page, name).click();
            await expect(locationTitle(page)).toHaveText(name);

            const here = await places();

            for (const part of ["menu", "counter"] as const) {
                for (const side of ["x", "y", "width", "height"] as const) {
                    expect(Math.abs(here[part][side] - main[part][side])).toBeLessThanOrEqual(1);
                }
            }
        }

        const frame = await boxOf(page.locator(".simulation-frame"));
        const rightEdge = main.menu.x + main.menu.width;

        expect(rightEdge).toBeGreaterThan(frame.x + frame.width * 0.8);
    });

    test("moves between the menu and the content with Tab, and into the content with the left arrow", async ({
        page,
    }) => {
        await page.goto("/videogames");
        await acceptConsent(page);
        await enter(page);

        const firstGame = page.locator(".simulation-screen").getByRole("option").first();

        await command(page, "Games").click();
        await expect(firstGame).toBeFocused();

        await command(page, "Games").focus();
        await page.keyboard.press("ArrowLeft");
        await expect(firstGame).toBeFocused();

        await page.keyboard.press("Tab");
        await expect(menu(page).locator('[role="option"][tabindex="0"]')).toBeFocused();

        await page.keyboard.press("Shift+Tab");
        await expect(firstGame).toBeFocused();
    });

    test("has one cursor: the hand follows the pointer, and the arrow keys carry on from it", async ({ page }) => {
        await page.goto("/videogames");
        await acceptConsent(page);
        await enter(page);

        await expect.poll(() => visibleHands(page)).toBe(1);

        await party(page)
            .getByRole("option", { name: /^PlayStation 1/ })
            .hover();

        await expect(party(page).getByRole("option", { name: /^PlayStation 1/ })).toBeFocused();
        await expect.poll(() => visibleHands(page)).toBe(1);

        await command(page, "Games").click();
        await expect(page.getByRole("listbox", { name: "Games" })).toBeVisible();

        const hovered = page.getByRole("option", { name: /^Final Fantasy VII\s?1997$/ });

        await hovered.hover();
        await expect(hovered).toBeFocused();
        await page.keyboard.press("ArrowDown");

        await expect(hovered).not.toBeFocused();
        await expect(page.locator(".simulation-root [data-highlighted]")).toHaveCount(1);
        await expect.poll(() => visibleHands(page)).toBe(1);
    });

    test("keeps one hand on Config: the checked colour has none unless the radio group holds the cursor", async ({
        page,
    }) => {
        await page.goto("/videogames");
        await acceptConsent(page);
        await enter(page);

        await command(page, "Config").click();
        await expect(page.getByRole("radio", { name: "Mako" })).toBeChecked();

        await expect(page.getByRole("radio", { name: "Mako" })).toBeFocused();
        await expect.poll(() => visibleHands(page)).toBe(1);

        await command(page, "Games").hover();
        await expect(command(page, "Games")).toBeFocused();
        await expect.poll(() => visibleHands(page)).toBe(1);

        await page.getByRole("radio", { name: "Mako" }).focus();
        await expect.poll(() => visibleHands(page)).toBe(1);

        await page.getByRole("switch", { name: "Sound" }).focus();
        await expect.poll(() => visibleHands(page)).toBe(1);
        await expect(page.locator(".simulation-config .mako-radio-indicator")).toHaveCSS("opacity", "0");
    });

    test("keeps one hand when the pointer is over a location bar button", async ({ page }) => {
        await page.goto("/videogames");
        await acceptConsent(page);
        await enter(page);

        await command(page, "Games").click();
        await page.getByRole("option", { name: /^Final Fantasy VII\s?1997$/ }).hover();
        await expect.poll(() => visibleHands(page)).toBe(1);

        await page.getByRole("button", { name: "Back" }).hover();
        await expect.poll(() => visibleHands(page)).toBe(1);
    });

    test("keeps one hand after a mouse click on the Sound button of the location bar", async ({ page }) => {
        await page.goto("/videogames");
        await acceptConsent(page);
        await enter(page);

        await page.getByRole("button", { name: /Change sound/ }).click();
        await expect(page.getByRole("button", { name: /Change sound/ })).toBeFocused();
        await expect.poll(() => visibleHands(page)).toBe(1);

        await page.mouse.move(0, 0);
        await expect.poll(() => visibleHands(page)).toBe(1);
    });

    test("shows the cover of the option under the pointer, and the selected command has no hand of its own", async ({
        page,
    }) => {
        await page.goto("/videogames");
        await acceptConsent(page);
        await enter(page);

        await command(page, "Games").click();
        const cover = page.locator(".simulation-game-cover-window img");
        const first = await cover.getAttribute("src");

        await page.getByRole("option", { name: /^Final Fantasy VII\s?1997$/ }).hover();

        await expect(cover).not.toHaveAttribute("src", first!);
        await expect.poll(() => visibleHands(page)).toBe(1);
        await expect(
            command(page, "Games").evaluate((item) => getComputedStyle(item, "::before").opacity),
        ).resolves.toBe("0");
    });

    test("keeps the focused option in view as the arrow keys move through a Console's Games", async ({ page }) => {
        await page.setViewportSize({ width: 1100, height: 520 });
        await page.goto("/videogames");
        await acceptConsent(page);
        await enter(page);

        await party(page)
            .getByRole("option", { name: /^Game Boy/ })
            .click();

        await walkInView(
            page,
            page.getByRole("listbox", { name: "Game Boy games" }).getByRole("option"),
            page.locator(".simulation-games .simulation-list-window"),
        );
    });

    test("keeps the focused option in view as the arrow keys move through the Consoles of the Main menu", async ({
        page,
    }) => {
        await page.setViewportSize({ width: 1100, height: 520 });
        await page.goto("/videogames");
        await acceptConsent(page);
        await enter(page);

        await command(page, "Consoles").click();

        await walkInView(page, party(page).getByRole("option"), page.locator(".simulation-party"));
    });

    test("does not scroll a list when the pointer focuses a partly hidden option", async ({ page }) => {
        await page.setViewportSize({ width: 1100, height: 520 });
        await page.goto("/videogames");
        await acceptConsent(page);
        await enter(page);

        await party(page)
            .getByRole("option", { name: /^Game Boy/ })
            .click();
        const listWindow = page.locator(".simulation-games .simulation-list-window");
        const options = page.getByRole("listbox", { name: "Game Boy games" }).getByRole("option");
        const windowBox = await boxOf(listWindow);
        const windowBottom = windowBox.y + windowBox.height;
        const clipped = await options.evaluateAll(
            (items, bottom) =>
                items.findIndex((item) => {
                    const rect = item.getBoundingClientRect();

                    return rect.top < bottom - 4 && rect.bottom > bottom + 2;
                }),
            windowBottom,
        );

        expect(clipped).toBeGreaterThan(0);

        const clippedBox = await boxOf(options.nth(clipped));

        await page.mouse.move(clippedBox.x + clippedBox.width / 2, clippedBox.y + 1);
        await page.mouse.move(clippedBox.x + clippedBox.width / 2, clippedBox.y + 3);

        await expect(options.nth(clipped)).toBeFocused();
        expect(await listWindow.evaluate((el) => el.scrollTop)).toBe(0);
    });

    test("wraps the cover in a window that hugs it, at the top of its column", async ({ page }) => {
        await page.goto("/videogames");
        await acceptConsent(page);
        await enter(page);

        await command(page, "Games").click();
        const cover = page.locator(".simulation-game-cover-window img");

        await expect.poll(() => cover.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);

        const window = await boxOf(page.locator(".simulation-game-cover-window"));
        const image = await boxOf(cover);
        const list = await boxOf(page.locator(".simulation-games .simulation-list-window"));

        expect(window.height - image.height).toBeLessThanOrEqual(40);
        expect(Math.abs(window.y - list.y)).toBeLessThanOrEqual(1);
        expect(image.width).toBeLessThanOrEqual(window.width);
    });

    test("names only the current screen in the location bar, on one line, and Back goes up one", async ({ page }) => {
        const centreOf = async (locator: Locator) => {
            const box = await boxOf(locator);

            return box.y + box.height / 2;
        };
        const oneLine = async () => {
            const back = await centreOf(page.getByRole("button", { name: "Back" }));

            expect(Math.abs((await centreOf(locationTitle(page))) - back)).toBeLessThanOrEqual(2);
            expect(
                Math.abs((await centreOf(locationBar(page).getByRole("button", { name: /Change sound/ }))) - back),
            ).toBeLessThanOrEqual(2);
        };

        await page.goto("/videogames");
        await acceptConsent(page);
        await enter(page);

        await command(page, "Games").click();
        await expect(locationTitle(page)).toHaveText("Games");
        await page.getByRole("option", { name: /^Final Fantasy VII\s?1997$/ }).click();
        await expect(locationTitle(page)).toHaveText("Status");
        await expect(locationBar(page).getByRole("link")).toHaveCount(0);
        await oneLine();

        await page.setViewportSize({ width: 390, height: 844 });
        await oneLine();

        await page.getByRole("button", { name: "Back" }).click();
        await expect(locationTitle(page)).toHaveText("Games");

        await page.getByRole("button", { name: "Back" }).click();
        await expect(locationTitle(page)).toHaveText("Videogames");
        await expect(page.getByRole("button", { name: "Back" })).toHaveCount(0);
        await expect(party(page)).toBeVisible();
        await expect(simulation(page)).toBeVisible();
    });

    test("leaves on browser Back from inside a screen and puts the focus back on the entry panel", async ({ page }) => {
        await page.goto("/videogames");
        await acceptConsent(page);
        await enter(page);
        await command(page, "Materia").click();
        await expect(page.getByRole("listbox", { name: "Materia" })).toBeVisible();

        await page.goBack();

        await expect(simulation(page)).toBeHidden();
        await expect(page).toHaveURL("/videogames");
        await expect(entryButton(page)).toBeFocused();
    });

    test("leaves on Escape from the Main menu without leaving a history entry behind", async ({ page }) => {
        await page.goto("/");
        await page.goto("/videogames");
        await acceptConsent(page);
        await enter(page);

        await page.keyboard.press("Escape");

        await expect(simulation(page)).toBeHidden();
        await expect(entryButton(page)).toBeFocused();

        await page.goBack();

        await expect(page).toHaveURL("/");
    });

    test("goes back one screen on Escape, and one screen deep is not the end", async ({ page }) => {
        await page.goto("/videogames");
        await acceptConsent(page);
        await enter(page);

        await command(page, "Config").click();
        await expect(page.getByRole("radio", { name: "Mako" })).toBeChecked();
        await page.keyboard.press("Escape");

        await expect(locationTitle(page)).toHaveText("Videogames");
        await expect(party(page)).toBeVisible();
        await expect(simulation(page)).toBeVisible();
    });

    test("asks about sound once: the choice is kept and the prompt does not come back", async ({ page }) => {
        await page.goto("/videogames");
        await acceptConsent(page);
        await enter(page);
        await expect.poll(() => sound(page)).toBe("off");

        await page.keyboard.press("Escape");
        await expect(simulation(page)).toBeHidden();
        await entryButton(page).click();

        await expect(simulation(page)).toBeVisible();
        await expect(soundQuestion(page)).toBeHidden();
    });

    test("opens on the Status of Final Fantasy VII from its own page, with its path, and marks Games", async ({
        page,
    }) => {
        await page.goto(finalFantasyVii);
        await acceptConsent(page);
        await expect(entryButton(page)).toContainText("press enter to continue");
        await expect(page.getByText(/in a Final Fantasy VII menu/)).toHaveCount(0);
        await enter(page);

        await expect(page.getByLabel("Final Fantasy VII status")).toBeVisible();
        await expect(page.getByRole("option", { name: "Open page" })).toBeFocused();
        await expect(locationTitle(page)).toHaveText("Status");
        await expect(menu(page).locator('[role="option"][aria-selected="true"]')).toHaveText(["Games"]);

        await page.keyboard.press("Escape");

        await expect(locationTitle(page)).toHaveText("Videogames");
        await expect(party(page)).toBeVisible();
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

    test("has an entry panel as wide as the stat cards above it: one button with its command and the hint to press enter", async ({
        page,
    }) => {
        await page.goto("/videogames");
        await acceptConsent(page);

        const grid = await boxOf(page.locator("div.grid-cols-2").first());
        const panel = await boxOf(entryButton(page));

        expect(Math.abs(panel.width - grid.width)).toBeLessThanOrEqual(2);
        await expect(entryButton(page)).toContainText("> load videogames simulation");
        await expect(entryButton(page)).toContainText("press enter to continue");
        await expect(entryButton(page)).not.toContainText("final_fantasy_vii");
        await expect(entryButton(page)).not.toContainText("[Y/n]");
        await expect(page.getByText(/as a Final Fantasy VII menu/)).toHaveCount(0);
        await expect(page.getByText(/in a Final Fantasy VII menu/)).toHaveCount(0);
    });

    test("gives the entry button the rounding of its panel, so its keyboard focus outline follows the corners", async ({
        page,
    }) => {
        await page.goto("/videogames");
        await acceptConsent(page);
        await entryButton(page).scrollIntoViewIfNeeded();

        await expect(async () => {
            await page.keyboard.press("Shift");
            await entryButton(page).focus();
            await expect(entryButton(page)).toBeFocused({ timeout: 500 });
        }).toPass({ timeout: 20000 });

        const radii = await entryButton(page).evaluate((button) => {
            const panelRadius = getComputedStyle(button.parentElement as HTMLElement).borderTopLeftRadius;
            const style = getComputedStyle(button);

            return {
                panel: panelRadius,
                corners: [
                    style.borderTopLeftRadius,
                    style.borderTopRightRadius,
                    style.borderBottomRightRadius,
                    style.borderBottomLeftRadius,
                ],
                outline: style.outlineStyle,
                focusVisible: button.matches(":focus-visible"),
            };
        });

        expect(parseFloat(radii.panel)).toBeGreaterThan(0);
        expect(radii.corners).toEqual([radii.panel, radii.panel, radii.panel, radii.panel]);
        expect(radii.focusVisible).toBe(true);
        expect(radii.outline).not.toBe("none");
    });

    test("starts on Enter with nothing focused, and asks the sound question when the preference is unchosen", async ({
        page,
    }) => {
        await page.goto("/videogames");
        await acceptConsent(page);
        await entryButton(page).scrollIntoViewIfNeeded();

        await expect(async () => {
            await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
            await page.keyboard.press("Enter");
            await expect(soundQuestion(page)).toBeVisible({ timeout: 2000 });
        }).toPass({ timeout: 20000 });

        await expect(soundYes(page)).toBeFocused();
        await expect(page.getByText("sound? [Y/n]")).toBeVisible();
        await expect(entryButton(page)).toHaveCount(0);
        await expect(simulation(page)).toBeHidden();
        await expect.poll(() => sound(page)).toBeNull();
    });

    test("answers the sound question with Y or N, and Esc backs out of it writing nothing", async ({ page }) => {
        await page.goto("/videogames");
        await acceptConsent(page);

        await start(page);
        await expect(soundQuestion(page)).toBeVisible();

        await page.keyboard.press("Escape");

        await expect(soundQuestion(page)).toBeHidden();
        await expect(entryButton(page)).toBeFocused();
        await expect(simulation(page)).toBeHidden();
        await expect.poll(() => sound(page)).toBeNull();

        await entryButton(page).click();
        await expect(soundQuestion(page)).toBeVisible();
        await page.keyboard.press("y");

        await expect(simulation(page)).toBeVisible();
        await expect.poll(() => sound(page)).toBe("on");
    });

    test("asks the sound question and opens the Main menu once it is answered", async ({ page }) => {
        await page.goto("/videogames");
        await acceptConsent(page);

        await start(page);

        await expect(simulation(page)).toBeHidden();

        await soundYes(page).click();

        await expect(simulation(page)).toBeVisible();
        await expect(menu(page)).toBeVisible();
        await expect.poll(() => sound(page)).not.toBeNull();
    });

    test("opens straight away when the Sound Preference is already chosen", async ({ page }) => {
        await page.addInitScript(() => {
            localStorage.setItem("fabrizioduroni_sound", "off");
        });
        await page.goto("/videogames");
        await acceptConsent(page);

        await start(page);

        await expect(simulation(page)).toBeVisible();
        await expect(soundQuestion(page)).toHaveCount(0);
        await expect(menu(page)).toBeVisible();
    });

    test("shows no Game facts window on Games, and a cover beside the list that follows the highlight", async ({
        page,
    }) => {
        await page.goto("/videogames");
        await acceptConsent(page);
        await enter(page);

        await command(page, "Games").click();
        await expect(locationTitle(page)).toHaveText("Games");
        await expect(page.getByLabel("Game facts")).toHaveCount(0);

        const cover = page.locator(".simulation-game-cover-window img:visible").first();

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
                const box = await boxOf(frame);

                expect(Math.abs(box.width / box.height - 4 / 3)).toBeLessThan(0.02);
                expect(box.width).toBeLessThanOrEqual(viewport.width);
                expect(box.height).toBeLessThanOrEqual(viewport.height);
                expect(Math.abs(box.x * 2 + box.width - viewport.width)).toBeLessThanOrEqual(2);
                expect(Math.abs(box.y * 2 + box.height - viewport.height)).toBeLessThanOrEqual(2);
            }).toPass({ timeout: 5000 });

            const overflow = await page
                .locator(".simulation-stage")
                .evaluate(
                    (stage) => stage.scrollWidth > stage.clientWidth + 1 || stage.scrollHeight > stage.clientHeight + 1,
                );

            expect(overflow).toBe(false);
        }
    });

    test("fills the whole screen with the Simulation on a phone, with the commands as a row at the bottom", async ({
        page,
    }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.goto("/videogames");
        await acceptConsent(page);
        await enter(page);

        const box = await boxOf(page.locator(".simulation-frame"));

        expect(box.width).toBe(390);
        expect(box.height).toBe(844);
        await expect(page.getByRole("button", { name: "Cancel" })).toHaveCount(0);

        for (const screenName of ["Consoles", "Games", "Config"]) {
            await command(page, screenName).click();

            const rows = await menu(page)
                .getByRole("option")
                .evaluateAll((options) => options.map((option) => option.getBoundingClientRect()));
            const bottom = Math.max(...rows.map((row) => row.bottom));

            expect(new Set(rows.map((row) => Math.round(row.y))).size).toBe(1);
            expect(bottom).toBeGreaterThan(844 - 40);
            expect(rows[0].x).toBeGreaterThanOrEqual(0);
            expect(Math.max(...rows.map((row) => row.right))).toBeLessThanOrEqual(390);
        }

        await expect(page.getByRole("button", { name: "Back" })).toBeVisible();
        await expect(page.getByLabel("Collection")).toBeHidden();

        await command(page, "Consoles").click();

        await expect(page.getByLabel("Collection")).toBeVisible();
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
