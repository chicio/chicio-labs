import { createHash } from "node:crypto";
import { expect, test } from "@playwright/test";

test.describe("keyboard rendering", () => {
    // Keep CSS positions fixed while reducing software raster work during parallel CI.
    test.use({ deviceScaleFactor: 0.5 });
    test.describe.configure({ timeout: 60000 });

    test("synchronizes legend, keyboard selection and reset", async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 720 });
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.goto("/");
        await expect(page.locator("canvas")).toHaveAttribute("data-renderer", /.+/, { timeout: 15000 });
        // Exclude the HTML overlay. Only the Agent Tooling socket changes on focus.
        const region = async (x: number, y: number) =>
            createHash("sha256")
                .update(await page.screenshot({ clip: { x, y, width: 130, height: 130 } }))
                .digest("hex");
        const socket = () => region(670, 495);
        const top = () => region(575, 80);
        const initial = await socket();
        const originalCamera = await top();
        const legend = page.getByRole("navigation");
        await expect(legend).toBeHidden();
        await page.getByRole("button", { name: /Owners/ }).click();
        await expect(legend.getByRole("button")).toHaveCount(7);
        const agent = legend.getByRole("button", { name: "Agent Tooling" });
        await agent.focus();
        await expect(agent).toHaveAttribute("data-active", "true");
        await expect.poll(socket).not.toEqual(initial);
        expect(await top()).toBe(originalCamera);
        await page.keyboard.press("Enter");
        await expect(legend).toBeHidden();
        await expect(page.getByRole("button", { name: "Back to reactor" })).toBeVisible();
        await expect.poll(top).not.toEqual(originalCamera);
        await page.keyboard.press("Escape");
        await expect.poll(top).toEqual(originalCamera);
        await expect.poll(socket).toEqual(initial);
        await expect(page.getByRole("button", { name: "Back to reactor" })).toBeHidden();
    });
});

test("picks Website at noon and records the rendered scene", async ({ page }, info) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto("/");
    const canvas = page.locator("canvas");
    await expect(canvas).toHaveAttribute("data-renderer", /.+/, { timeout: 15000 });
    await info.attach("reactor", { body: await page.screenshot(), contentType: "image/png" });
    await page.mouse.click(640, 138);
    await expect(page.locator("output")).toHaveText("Website");
    await page.mouse.move(0, 0);
    await expect(page.getByRole("button", { name: "Back to reactor" })).toBeVisible();
    await expect(page.locator("output")).toHaveText("Website");
});
