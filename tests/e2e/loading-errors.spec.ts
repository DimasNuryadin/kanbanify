import { expect, test } from "@playwright/test";
import { loginDemo, seedSessionInContext, WEB_URL } from "./helpers";

test.describe("QA-06: Live API loading skeleton without mock flash", () => {
  test("shows loading skeleton instead of seed mock board while API responds slowly", async ({
    browser,
    request,
  }) => {
    const admin = await loginDemo(request, "alex@kanbanify.dev");
    const ctx = await browser.newContext();
    await seedSessionInContext(ctx, admin);
    const page = await ctx.newPage();

    try {
      await page.route("**/api/v1/boards**", async (route) => {
        await new Promise((r) => setTimeout(r, 900));
        await route.continue();
      });

      await page.goto(`${WEB_URL}/`, { waitUntil: "domcontentloaded" });
      await expect(page.getByTestId("board-loading-skeleton")).toBeVisible();
      // Mock seed card title must not flash before live fetch resolves
      await expect(page.getByText("Real-Time WebSocket Broadcast")).toHaveCount(0);

      // Once API resolves, skeleton disappears
      await expect(page.getByTestId("board-loading-skeleton")).toHaveCount(0, {
        timeout: 10_000,
      });
    } finally {
      await ctx.close();
    }
  });
});
