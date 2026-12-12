import type { Page } from "./fixtures";

/**
 * Reads a value from the page without activating it. Playwright runs its own evaluations (`page.evaluate` and every
 * locator check) as a user gesture in Chromium, so they give the page the user activation the Matrix Background Music
 * waits for: on a slow machine a page can start after such a check and rightly makes its audio context. A plain
 * DevTools evaluation is not a gesture, so a test about what happens before the first click reads the page only through
 * this.
 */
export const readWithoutGesture = async <T>(page: Page, expression: string): Promise<T> => {
    const session = await page.context().newCDPSession(page);

    try {
        const { result } = await session.send("Runtime.evaluate", { expression, returnByValue: true });

        return result.value as T;
    } finally {
        await session.detach();
    }
};
