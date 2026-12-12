import { test, expect } from "./fixtures";
import type { Page } from "./fixtures";

const marker = "__internalLinksMarker";

const markDocument = (page: Page) => page.evaluate((name) => Object.assign(window, { [name]: true }), marker);

const documentSurvived = (page: Page) =>
    page.evaluate((name) => (window as never as Record<string, unknown>)[name], marker);

test.describe("Internal links never reload the page", () => {
    test("the blog's Next and Previous pills navigate client-side", async ({ page }) => {
        await page.goto("/blog");
        await markDocument(page);

        await page.getByRole("link", { name: "Next", exact: true }).click();
        await expect(page).toHaveURL(/\/blog\/posts\/2$/);
        await expect(page.getByRole("link", { name: "Previous", exact: true })).toBeVisible();
        expect(await documentSurvived(page)).toBe(true);

        await page.getByRole("link", { name: "Previous", exact: true }).click();
        await expect(page).toHaveURL(/\/blog$/);
        expect(await documentSurvived(page)).toBe(true);
    });

    test("a DSA roadmap topic link navigates client-side", async ({ page }) => {
        await page.goto("/data-structures-and-algorithms/roadmap");
        await markDocument(page);

        await page.getByRole("link", { name: "Arrays" }).click();
        await expect(page).toHaveURL(/\/data-structures-and-algorithms\/topic\/array$/);
        await expect(page.getByRole("heading", { name: "Array", level: 1 })).toBeVisible();
        expect(await documentSurvived(page)).toBe(true);
    });

    test("a DSA exercises-table link navigates client-side", async ({ page }) => {
        await page.goto("/data-structures-and-algorithms/topic/array");
        await markDocument(page);

        await page.getByRole("link", { name: "Move Zeroes" }).click();
        await expect(page).toHaveURL(/\/data-structures-and-algorithms\/topic\/array\/exercise\/move-zeros$/);
        await expect(page.getByRole("heading", { name: "Move Zeroes", level: 1 })).toBeVisible();
        expect(await documentSurvived(page)).toBe(true);
    });

    test("an in-text link in a Post navigates client-side", async ({ page }) => {
        await page.goto("/blog/post/2025/04/02/react-native-skia-text-gradient");
        await markDocument(page);

        await page.getByRole("link", { name: "latest post", exact: true }).click();
        await expect(page).toHaveURL(/\/blog\/post\/2025\/03\/17\/locale-ios-app-device$/);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        expect(await documentSurvived(page)).toBe(true);
    });

    test("an axis label of the blog stats charts navigates client-side", async ({ page }) => {
        await page.goto("/blog/stats");
        await markDocument(page);

        const axisLink = page.locator('svg a[href^="/blog/tag/"]').first();
        await axisLink.scrollIntoViewIfNeeded();
        await expect(axisLink).toBeVisible();
        const href = await axisLink.getAttribute("href");
        await axisLink.click();

        await expect(page).toHaveURL(new RegExp(`${href}$`));
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        expect(await documentSurvived(page)).toBe(true);
    });

    test("an axis label of the blog stats charts stays focusable from the keyboard", async ({ page }) => {
        await page.goto("/blog/stats");
        await markDocument(page);

        const axisLink = page.locator('svg a[href^="/blog/tag/"]').first();
        await axisLink.scrollIntoViewIfNeeded();
        await axisLink.focus();
        await expect(axisLink).toBeFocused();
        await page.keyboard.press("Enter");

        await expect(page).toHaveURL(/\/blog\/tag\//);
        expect(await documentSurvived(page)).toBe(true);
    });

    test("a heading anchor still jumps within the page", async ({ page }) => {
        await page.goto("/blog/post/2026/06/01/app-js-conf-2026");
        await markDocument(page);

        const anchor = page.locator("a.heading-anchor").first();
        const hash = await anchor.getAttribute("href");
        expect(hash).toMatch(/^#/);
        await anchor.click();

        await expect(page).toHaveURL(new RegExp(`${hash}$`));
        expect(await documentSurvived(page)).toBe(true);
    });
});
