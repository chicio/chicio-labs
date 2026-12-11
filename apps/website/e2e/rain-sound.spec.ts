import { test, expect, type Page } from "./fixtures";

const dropCount = (page: Page) => page.evaluate(() => (window as unknown as { rainDrops: number }).rainDrops);

/**
 * Counts the Rain Sound's drops. A drop is a burst of noise: a buffer source started with a time, an offset and a
 * duration, which nothing else on these pages does.
 */
const watchDrops = async (page: Page) => {
    await page.addInitScript(() => {
        const scoped = window as unknown as { rainDrops: number };
        const start = AudioBufferSourceNode.prototype.start;

        scoped.rainDrops = 0;
        AudioBufferSourceNode.prototype.start = function (...args: Parameters<typeof start>) {
            if (args.length === 3) {
                scoped.rainDrops += 1;
            }

            return start.apply(this, args);
        };
    });
};

const contextCount = (page: Page) =>
    page.evaluate(() => (window as unknown as { audioContexts: number }).audioContexts);

/** Counts every audio context the page tries to create, whether or not the browser lets it run. */
const watchContexts = async (page: Page) => {
    await page.addInitScript(() => {
        const scoped = window as unknown as {
            audioContexts: number;
            AudioContext: typeof AudioContext;
            webkitAudioContext?: typeof AudioContext;
        };
        const Original = scoped.AudioContext;

        scoped.audioContexts = 0;

        class Counted extends Original {
            constructor(...args: ConstructorParameters<typeof AudioContext>) {
                scoped.audioContexts += 1;
                super(...args);
            }
        }

        scoped.AudioContext = Counted;

        if (scoped.webkitAudioContext !== undefined) {
            scoped.webkitAudioContext = Counted;
        }
    });
};

/**
 * Reads a value from the page without activating it. Playwright runs its own evaluations (`page.evaluate` and every
 * locator check) as a user gesture in Chromium, so they give the page the user activation the Rain Sound waits for: on
 * a slow machine the rain starts falling after such a check and rightly makes its audio context. A plain DevTools
 * evaluation is not a gesture.
 */
const readWithoutGesture = async <T>(page: Page, expression: string): Promise<T> => {
    const session = await page.context().newCDPSession(page);

    try {
        const { result } = await session.send("Runtime.evaluate", { expression, returnByValue: true });

        return result.value as T;
    } finally {
        await session.detach();
    }
};

const chooseSound = (page: Page, value: "on" | "off") =>
    page.addInitScript((choice) => {
        localStorage.setItem("fabrizioduroni_sound", choice);
    }, value);

test.describe("Rain Sound", () => {
    test.beforeEach(async ({ page }) => {
        await page.addInitScript(() => {
            localStorage.setItem("fabrizioduroni_cookieConsent", "accepted");
        });
        await watchDrops(page);
        await watchContexts(page);
    });

    test("rains drops on a page with falling rain once the visitor has clicked, with nothing chosen", async ({
        page,
    }) => {
        await page.goto("/blog");
        await page.mouse.click(10, 10);

        await expect.poll(() => dropCount(page), { timeout: 10000 }).toBeGreaterThan(5);
    });

    test("makes no audio context, and logs no autoplay warning, before the visitor's first gesture", async ({
        page,
    }) => {
        const messages: string[] = [];
        page.on("console", (message) => messages.push(message.text()));

        await page.goto("/blog");
        await expect
            .poll(() => readWithoutGesture<number>(page, 'document.querySelectorAll("canvas").length'))
            .toBeGreaterThan(0);
        await page.waitForTimeout(1500);

        expect(
            await readWithoutGesture(
                page,
                "({ active: navigator.userActivation.hasBeenActive, contexts: window.audioContexts, drops: window.rainDrops })",
            ),
        ).toEqual({ active: false, contexts: 0, drops: 0 });
        expect(messages.filter((text) => text.includes("AudioContext was not allowed to start"))).toEqual([]);

        await page.mouse.click(10, 10);

        await expect.poll(() => contextCount(page)).toBe(1);
        await expect.poll(() => dropCount(page), { timeout: 10000 }).toBeGreaterThan(5);
    });

    test("rains drops on the 404 too", async ({ page }) => {
        await page.goto("/this-page-does-not-exist");
        await page.mouse.click(10, 10);

        await expect.poll(() => dropCount(page), { timeout: 10000 }).toBeGreaterThan(5);
    });

    test("makes no sound at off, even after a click", async ({ page }) => {
        await chooseSound(page, "off");
        await page.goto("/blog");
        await page.mouse.click(10, 10);
        await expect(page.locator("canvas").first()).toBeAttached();
        await page.waitForTimeout(1500);

        expect(await dropCount(page)).toBe(0);
    });

    test("makes no sound when the rain is not falling (motion off)", async ({ page }) => {
        await page.addInitScript(() => {
            localStorage.setItem("fabrizioduroni_motion", "off");
        });
        await page.goto("/blog");
        await page.mouse.click(10, 10);
        await page.waitForTimeout(1500);

        expect(await dropCount(page)).toBe(0);
    });

    test("stops when the Sound Preference is turned off, and plays again when turned back on", async ({ page }) => {
        await page.goto("/blog");
        await page.mouse.click(10, 10);
        await expect.poll(() => dropCount(page), { timeout: 10000 }).toBeGreaterThan(5);

        await page.evaluate(() => localStorage.setItem("fabrizioduroni_sound", "off"));
        await page.evaluate(() => window.dispatchEvent(new Event("sound-change")));
        await page.waitForTimeout(500);
        const stopped = await dropCount(page);
        await page.waitForTimeout(1000);
        expect(await dropCount(page)).toBe(stopped);

        await page.evaluate(() => localStorage.setItem("fabrizioduroni_sound", "on"));
        await page.evaluate(() => window.dispatchEvent(new Event("sound-change")));

        await expect.poll(() => dropCount(page), { timeout: 10000 }).toBeGreaterThan(stopped + 5);
    });
});
