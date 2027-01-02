import { expect, test } from "@playwright/test";

test("synchronizes legend, keyboard selection and reset", async ({ page }) => {
    await page.goto("/");
    const legend = page.getByRole("navigation");
    await expect(legend).toBeHidden();
    await page.getByRole("button", { name: /Owners/ }).click();
    await expect(legend.getByRole("button")).toHaveCount(7);
    const agent = legend.getByRole("button", { name: "Agent Tooling" });
    await agent.focus();
    await expect(agent).toHaveAttribute("data-active", "true");
    await page.keyboard.press("Enter");
    await expect(legend).toBeHidden();
    await expect(page.getByRole("button", { name: "Back to reactor" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "Back to reactor" })).toBeHidden();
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
