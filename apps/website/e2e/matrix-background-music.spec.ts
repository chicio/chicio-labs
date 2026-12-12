import { test, expect, type Page } from "./fixtures";
import { readWithoutGesture } from "./read-without-gesture";

const chirpCount = (page: Page) => page.evaluate(() => (window as unknown as { musicChirps: number }).musicChirps);

const filterCount = (page: Page) => page.evaluate(() => (window as unknown as { musicFilters: number }).musicFilters);

const clipCounts = (page: Page) =>
    page.evaluate(() => (window as unknown as { musicClips: { boom: number; slices: number } }).musicClips);

/**
 * Counts the Matrix Background Music's chirps: each is an oscillator started with a time, which nothing else on these
 * pages does (the Terminal's sounds are the only other oscillators, and it is not open). Also counts what plays of the
 * two audio files: the boom is a buffer source started with a time only, a room slice one started with a time and an
 * offset. The files the specs serve differ in length (a 5 second boom, a 20 second room), which tells them apart.
 */
const watchSound = async (page: Page) => {
    await page.addInitScript(() => {
        const scoped = window as unknown as {
            musicChirps: number;
            musicClips: { boom: number; slices: number };
            musicFilters: number;
        };
        const createFilter = BaseAudioContext.prototype.createBiquadFilter;
        const startOscillator = OscillatorNode.prototype.start;
        const startSource = AudioBufferSourceNode.prototype.start;

        scoped.musicChirps = 0;
        scoped.musicClips = { boom: 0, slices: 0 };
        scoped.musicFilters = 0;
        BaseAudioContext.prototype.createBiquadFilter = function (...args: Parameters<typeof createFilter>) {
            scoped.musicFilters += 1;

            return createFilter.apply(this, args);
        };
        OscillatorNode.prototype.start = function (...args: Parameters<typeof startOscillator>) {
            scoped.musicChirps += 1;

            return startOscillator.apply(this, args);
        };
        AudioBufferSourceNode.prototype.start = function (...args: Parameters<typeof startSource>) {
            const duration = this.buffer?.duration ?? 0;

            if (args.length === 1 && duration < 8) {
                scoped.musicClips.boom += 1;
            } else if (args.length === 2 && duration > 15) {
                scoped.musicClips.slices += 1;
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

/**
 * Serves the Matrix Background Music's two files as silence, counting each request. A page-level route wins over the
 * fixture's abort of every audio request.
 */
const serveMusicFiles = async (page: Page) => {
    const requests = { room: 0, boom: 0 };

    await page.route("**/media/audio/rain-sound-room.mp3", (route) => {
        requests.room += 1;

        return route.fulfill({ status: 200, contentType: "audio/wav", body: silentWav(20) });
    });
    await page.route("**/media/audio/rain-sound-boom.mp3", (route) => {
        requests.boom += 1;

        return route.fulfill({ status: 200, contentType: "audio/wav", body: silentWav(5) });
    });

    return requests;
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

const chooseSound = (page: Page, value: "on" | "off") =>
    page.addInitScript((choice) => {
        localStorage.setItem("fabrizioduroni_sound", choice);
    }, value);

const setSoundPreference = async (page: Page, value: "on" | "off") => {
    await page.evaluate((choice) => localStorage.setItem("fabrizioduroni_sound", choice), value);
    await page.evaluate(() => window.dispatchEvent(new Event("sound-change")));
};

const KONAMI_KEYS = [
    "ArrowUp",
    "ArrowUp",
    "ArrowDown",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
    "ArrowLeft",
    "ArrowRight",
    "b",
    "a",
];

const prepare = async (page: Page) => {
    await page.addInitScript(() => {
        localStorage.setItem("fabrizioduroni_cookieConsent", "accepted");
    });
    await watchSound(page);
    await watchContexts(page);
};

test.describe("Matrix Background Music", () => {
    test.beforeEach(async ({ page }) => {
        await prepare(page);
    });

    test("plays chirps once the visitor has clicked, with nothing chosen", async ({ page }) => {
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
                "({ active: navigator.userActivation.hasBeenActive, contexts: window.audioContexts, chirps: window.musicChirps })",
            ),
        ).toEqual({ active: false, contexts: 0, chirps: 0 });
        expect(messages.filter((text) => text.includes("AudioContext was not allowed to start"))).toEqual([]);

        await page.mouse.click(10, 10);

        await expect.poll(() => contextCount(page)).toBe(1);
        await expect.poll(() => chirpCount(page), { timeout: 10000 }).toBeGreaterThan(10);
    });

    test("plays on the 404 too", async ({ page }) => {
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

    test("plays with the rain stopped (motion off): it does not depend on the rain", async ({ page }) => {
        await page.addInitScript(() => {
            localStorage.setItem("fabrizioduroni_motion", "off");
        });
        await page.goto("/blog");
        await page.mouse.click(10, 10);

        await expect.poll(() => chirpCount(page), { timeout: 10000 }).toBeGreaterThan(10);
    });

    test("stops when the Sound Preference is turned off, and plays again when turned back on", async ({ page }) => {
        await page.goto("/blog");
        await page.mouse.click(10, 10);
        await expect.poll(() => chirpCount(page), { timeout: 10000 }).toBeGreaterThan(10);

        await setSoundPreference(page, "off");
        await page.waitForTimeout(500);
        const stopped = await chirpCount(page);
        await page.waitForTimeout(1000);
        expect(await chirpCount(page)).toBe(stopped);

        await setSoundPreference(page, "on");

        await expect.poll(() => chirpCount(page), { timeout: 10000 }).toBeGreaterThan(stopped + 10);
    });

    test("plays the room and the boom from the two files once the visitor has clicked: the boom once, the room as endless slices", async ({
        page,
    }) => {
        await serveMusicFiles(page);
        await page.goto("/blog");
        await page.mouse.click(10, 10);

        await expect.poll(() => clipCounts(page).then(({ boom }) => boom), { timeout: 15000 }).toBe(1);
        await expect.poll(() => clipCounts(page).then(({ slices }) => slices), { timeout: 15000 }).toBeGreaterThan(0);
        await expect.poll(() => chirpCount(page)).toBeGreaterThan(10);

        await setSoundPreference(page, "off");
        await page.waitForTimeout(500);
        const { slices } = await clipCounts(page);
        await setSoundPreference(page, "on");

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

    test("carries on through a client-side navigation: the same session, no restart, no new fetch, no second boom", async ({
        page,
    }) => {
        const requests = await serveMusicFiles(page);
        await page.goto("/blog");
        await page.mouse.click(10, 10);
        await expect.poll(() => clipCounts(page).then(({ boom }) => boom), { timeout: 15000 }).toBe(1);
        await expect.poll(() => clipCounts(page).then(({ slices }) => slices), { timeout: 15000 }).toBeGreaterThan(0);
        expect(await filterCount(page)).toBe(3);
        const before = await chirpCount(page);
        const slicesBefore = (await clipCounts(page)).slices;

        await page.getByRole("heading", { name: "App.js Conf 2026", level: 3 }).first().click();
        await expect(page).toHaveURL(/\/blog\/post\/2026\/06\/01\/app-js-conf-2026/);
        await expect(page.getByRole("heading", { name: "App.js Conf 2026", level: 1 })).toBeVisible();
        await expect.poll(() => chirpCount(page), { timeout: 10000 }).toBeGreaterThan(before + 10);

        await page.getByRole("link", { name: "Blog" }).first().click();
        await expect(page).toHaveURL(/\/blog$/);
        await expect
            .poll(() => clipCounts(page).then(({ slices }) => slices), { timeout: 15000 })
            .toBeGreaterThan(slicesBefore);

        expect(await filterCount(page)).toBe(3);
        expect(await contextCount(page)).toBe(1);
        expect((await clipCounts(page)).boom).toBe(1);
        expect(requests).toEqual({ room: 1, boom: 1 });
    });

    test("plays the boom once per tab: a reload of the page does not boom again, a new tab does", async ({
        page,
        context,
    }) => {
        await serveMusicFiles(page);
        await page.goto("/blog");
        await page.mouse.click(10, 10);
        await expect.poll(() => clipCounts(page).then(({ boom }) => boom), { timeout: 15000 }).toBe(1);

        await page.reload();
        await page.mouse.click(10, 10);
        await expect.poll(() => clipCounts(page).then(({ slices }) => slices), { timeout: 15000 }).toBeGreaterThan(0);
        expect((await clipCounts(page)).boom).toBe(0);

        const another = await context.newPage();
        await prepare(another);
        await serveMusicFiles(another);
        await another.goto("/blog");
        await another.mouse.click(10, 10);

        await expect.poll(() => clipCounts(another).then(({ boom }) => boom), { timeout: 15000 }).toBe(1);
    });

    test("starts on arrival, with no new gesture, when the browser carries the activation into the new page", async ({
        page,
    }) => {
        await page.goto("/blog");
        await page.mouse.click(10, 10);
        await expect.poll(() => chirpCount(page), { timeout: 10000 }).toBeGreaterThan(10);
        await page.evaluate(() => {
            const link = document.createElement("a");

            link.href = "/about-me";
            link.id = "full-load";
            link.textContent = "full load";
            link.style.cssText = "position:fixed;top:0;left:0;z-index:99999;padding:20px;background:#000;color:#fff";
            document.body.append(link);
        });

        await page.locator("#full-load").click();
        await expect(page).toHaveURL(/\/about-me$/);

        await expect
            .poll(() => readWithoutGesture<number>(page, "window.musicChirps"), { timeout: 10000 })
            .toBeGreaterThan(10);
    });

    test("makes its context on arrival after a click, and waits for the first gesture where the browser keeps it suspended", async ({
        page,
    }) => {
        await page.goto("/blog");
        await page.mouse.click(10, 10);
        await expect.poll(() => chirpCount(page), { timeout: 10000 }).toBeGreaterThan(10);

        await page.goto("/about-me");
        await expect.poll(() => readWithoutGesture<number>(page, "window.audioContexts")).toBe(1);

        expect(await readWithoutGesture<boolean>(page, "navigator.userActivation.hasBeenActive")).toBe(false);
        expect(await readWithoutGesture<number>(page, "window.musicChirps")).toBe(0);

        await page.mouse.click(10, 10);

        await expect.poll(() => chirpCount(page), { timeout: 10000 }).toBeGreaterThan(10);
        expect(await contextCount(page)).toBe(1);
    });

    test("hears the boom on the page after the first one when the visitor left before it started", async ({ page }) => {
        let boomRequests = 0;

        await page.route("**/media/audio/rain-sound-boom.mp3", async (route) => {
            boomRequests += 1;

            if (boomRequests === 1) {
                await new Promise((resolve) => setTimeout(resolve, 2500));
            }

            return route.fulfill({ status: 200, contentType: "audio/wav", body: silentWav(5) });
        });
        await page.route("**/media/audio/rain-sound-room.mp3", (route) =>
            route.fulfill({ status: 200, contentType: "audio/wav", body: silentWav(20) }),
        );
        await page.goto("/blog");
        await page.mouse.click(10, 10);
        await expect.poll(() => chirpCount(page), { timeout: 10000 }).toBeGreaterThan(0);
        expect((await clipCounts(page)).boom).toBe(0);

        await page.goto("/about-me");
        await page.mouse.click(10, 10);

        await expect.poll(() => clipCounts(page).then(({ boom }) => boom), { timeout: 15000 }).toBe(1);
    });

    test("does not boom again on a page load after the boom was heard, started on arrival or not", async ({ page }) => {
        await serveMusicFiles(page);
        await page.goto("/blog");
        await page.mouse.click(10, 10);
        await expect.poll(() => clipCounts(page).then(({ boom }) => boom), { timeout: 15000 }).toBe(1);

        await page.goto("/about-me");
        await page.mouse.click(10, 10);
        await expect.poll(() => clipCounts(page).then(({ slices }) => slices), { timeout: 15000 }).toBeGreaterThan(0);

        expect((await clipCounts(page)).boom).toBe(0);
    });

    test("goes quiet while an Easter Egg's film clip plays, and plays again when it is closed", async ({ page }) => {
        await page.goto("/");
        await page.mouse.click(10, 10);
        await expect.poll(() => chirpCount(page), { timeout: 10000 }).toBeGreaterThan(10);

        const dialog = page.getByRole("dialog", { name: "I Know Kung Fu" });

        await expect(async () => {
            for (const key of KONAMI_KEYS) {
                await page.keyboard.press(key);
            }
            await expect(dialog).toBeVisible({ timeout: 2000 });
        }).toPass({ timeout: 20000 });

        await page.waitForTimeout(700);
        const quiet = await chirpCount(page);
        await page.waitForTimeout(1500);
        expect(await chirpCount(page)).toBe(quiet);

        await page.getByRole("button", { name: "Close" }).click();
        await expect(dialog).toBeHidden();

        await expect.poll(() => chirpCount(page), { timeout: 10000 }).toBeGreaterThan(quiet + 10);
    });
});
