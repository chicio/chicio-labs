import { test, expect, type Page } from "./fixtures";

const chirpCount = (page: Page) => page.evaluate(() => (window as unknown as { rainChirps: number }).rainChirps);

const clipCounts = (page: Page) =>
    page.evaluate(() => (window as unknown as { rainClips: { boom: number; slices: number } }).rainClips);

/**
 * Counts the Rain Sound's chirps: each is an oscillator started with a time, which nothing else on these pages does
 * (the Terminal's sounds are the only other oscillators, and it is not open). Also counts what plays of the two audio
 * files: the boom is a buffer source started with a time only, a room slice one started with a time and an offset.
 * The files the specs serve differ in length (a 5 second boom, a 20 second room), which tells them apart.
 */
const watchSound = async (page: Page) => {
    await page.addInitScript(() => {
        const scoped = window as unknown as { rainChirps: number; rainClips: { boom: number; slices: number } };
        const startOscillator = OscillatorNode.prototype.start;
        const startSource = AudioBufferSourceNode.prototype.start;

        scoped.rainChirps = 0;
        scoped.rainClips = { boom: 0, slices: 0 };
        OscillatorNode.prototype.start = function (...args: Parameters<typeof startOscillator>) {
            scoped.rainChirps += 1;

            return startOscillator.apply(this, args);
        };
        AudioBufferSourceNode.prototype.start = function (...args: Parameters<typeof startSource>) {
            const duration = this.buffer?.duration ?? 0;

            if (args.length === 1 && duration < 8) {
                scoped.rainClips.boom += 1;
            } else if (args.length === 2 && duration > 15) {
                scoped.rainClips.slices += 1;
            }

            return startSource.apply(this, args);
        };
    });
};

/** A silent mono 16-bit WAV of `seconds` seconds, built in memory: no audio file is committed. */
const silentWav = (seconds: number) => {
    const sampleRate = 8000;
    const samples = sampleRate * seconds;
    const wav = Buffer.alloc(44 + samples * 2);

    wav.write("RIFF", 0);
    wav.writeUInt32LE(36 + samples * 2, 4);
    wav.write("WAVEfmt ", 8);
    wav.writeUInt32LE(16, 16);
    wav.writeUInt16LE(1, 20);
    wav.writeUInt16LE(1, 22);
    wav.writeUInt32LE(sampleRate, 24);
    wav.writeUInt32LE(sampleRate * 2, 28);
    wav.writeUInt16LE(2, 32);
    wav.writeUInt16LE(16, 34);
    wav.write("data", 36);
    wav.writeUInt32LE(samples * 2, 40);

    return wav;
};

/** Serves the Rain Sound's two files as silence. A page-level route wins over the fixture's abort of every audio request. */
const serveRainSoundFiles = async (page: Page) => {
    await page.route("**/media/audio/rain-sound-room.mp3", (route) =>
        route.fulfill({ status: 200, contentType: "audio/wav", body: silentWav(20) }),
    );
    await page.route("**/media/audio/rain-sound-boom.mp3", (route) =>
        route.fulfill({ status: 200, contentType: "audio/wav", body: silentWav(5) }),
    );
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
        await watchSound(page);
        await watchContexts(page);
    });

    test("plays chirps on a page with falling rain once the visitor has clicked, with nothing chosen", async ({
        page,
    }) => {
        await page.goto("/blog");
        await page.mouse.click(10, 10);

        await expect.poll(() => chirpCount(page), { timeout: 10000 }).toBeGreaterThan(10);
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
                "({ active: navigator.userActivation.hasBeenActive, contexts: window.audioContexts, chirps: window.rainChirps })",
            ),
        ).toEqual({ active: false, contexts: 0, chirps: 0 });
        expect(messages.filter((text) => text.includes("AudioContext was not allowed to start"))).toEqual([]);

        await page.mouse.click(10, 10);

        await expect.poll(() => contextCount(page)).toBe(1);
        await expect.poll(() => chirpCount(page), { timeout: 10000 }).toBeGreaterThan(10);
    });

    test("plays chirps on the 404 too", async ({ page }) => {
        await page.goto("/this-page-does-not-exist");
        await page.mouse.click(10, 10);

        await expect.poll(() => chirpCount(page), { timeout: 10000 }).toBeGreaterThan(10);
    });

    test("makes no sound at off, even after a click", async ({ page }) => {
        await chooseSound(page, "off");
        await page.goto("/blog");
        await page.mouse.click(10, 10);
        await expect(page.locator("canvas").first()).toBeAttached();
        await page.waitForTimeout(1500);

        expect(await chirpCount(page)).toBe(0);
    });

    test("makes no sound when the rain is not falling (motion off)", async ({ page }) => {
        await page.addInitScript(() => {
            localStorage.setItem("fabrizioduroni_motion", "off");
        });
        await page.goto("/blog");
        await page.mouse.click(10, 10);
        await page.waitForTimeout(1500);

        expect(await chirpCount(page)).toBe(0);
    });

    test("stops when the Sound Preference is turned off, and plays again when turned back on", async ({ page }) => {
        await page.goto("/blog");
        await page.mouse.click(10, 10);
        await expect.poll(() => chirpCount(page), { timeout: 10000 }).toBeGreaterThan(10);

        await page.evaluate(() => localStorage.setItem("fabrizioduroni_sound", "off"));
        await page.evaluate(() => window.dispatchEvent(new Event("sound-change")));
        await page.waitForTimeout(500);
        const stopped = await chirpCount(page);
        await page.waitForTimeout(1000);
        expect(await chirpCount(page)).toBe(stopped);

        await page.evaluate(() => localStorage.setItem("fabrizioduroni_sound", "on"));
        await page.evaluate(() => window.dispatchEvent(new Event("sound-change")));

        await expect.poll(() => chirpCount(page), { timeout: 10000 }).toBeGreaterThan(stopped + 10);
    });

    test("plays the room and the boom from the two files once the visitor has clicked: the boom once, the room as endless slices", async ({
        page,
    }) => {
        await serveRainSoundFiles(page);
        await page.goto("/blog");
        await page.mouse.click(10, 10);

        await expect.poll(() => clipCounts(page).then(({ boom }) => boom), { timeout: 15000 }).toBe(1);
        await expect.poll(() => clipCounts(page).then(({ slices }) => slices), { timeout: 15000 }).toBeGreaterThan(0);
        await expect.poll(() => chirpCount(page)).toBeGreaterThan(10);

        await page.evaluate(() => localStorage.setItem("fabrizioduroni_sound", "off"));
        await page.evaluate(() => window.dispatchEvent(new Event("sound-change")));
        await page.waitForTimeout(500);
        const { slices } = await clipCounts(page);
        await page.evaluate(() => localStorage.setItem("fabrizioduroni_sound", "on"));
        await page.evaluate(() => window.dispatchEvent(new Event("sound-change")));

        await expect
            .poll(() => clipCounts(page).then((counts) => counts.slices), { timeout: 10000 })
            .toBeGreaterThan(slices);
        expect((await clipCounts(page)).boom).toBe(1);
    });

    test("plays the chirps alone, with no error, when the two files cannot be had", async ({ page }) => {
        const errors: string[] = [];
        // the suite blocks service workers, which makes the Serwist provider throw on `registration.waiting`: not the sound
        page.on("pageerror", (error) => {
            if (!error.message.includes("waiting")) {
                errors.push(error.message);
            }
        });

        await page.goto("/blog");
        await page.mouse.click(10, 10);

        await expect.poll(() => chirpCount(page), { timeout: 10000 }).toBeGreaterThan(10);
        await page.waitForTimeout(4500);

        expect(await clipCounts(page)).toEqual({ boom: 0, slices: 0 });
        expect(errors).toEqual([]);
    });
});
