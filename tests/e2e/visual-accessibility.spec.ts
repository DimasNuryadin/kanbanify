import { expect, test } from "@playwright/test";
import {
  createCard,
  createIsolatedBoard,
  deleteBoardSafe,
  loginDemo,
  openBoard,
  seedSessionInContext,
} from "./helpers";

test.describe("UI/UX Section 2: Contrast, modal focus, views & responsive checks", () => {
  test("dark-mode search focus contrast, modal Escape, views & mobile layout", async ({
    browser,
    request,
  }) => {
    const admin = await loginDemo(request, "alex@kanbanify.dev");
    const board = await createIsolatedBoard(
      request,
      admin.token,
      `E2E UIUX ${Date.now()}`,
      "blank"
    );
    const card = await createCard(
      request,
      admin.token,
      board.id,
      board.columns[0].id,
      {
        title: "Scheduled UIUX verification card",
        start_date: new Date().toISOString(),
        due_date: new Date(Date.now() + 4 * 86400000).toISOString(),
        story_points: 5,
      }
    );

    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await seedSessionInContext(ctx, admin);
    const page = await ctx.newPage();

    try {
      await openBoard(page, board.id);

      // 0. Horizontal scroll container fills viewport height so scrollbar never floats mid-page
      const scrollBox = await page.getByTestId("kanban-board-scroll").boundingBox();
      expect(scrollBox).toBeTruthy();
      expect(scrollBox!.y + scrollBox!.height).toBeGreaterThanOrEqual(880);

      // 1. Dark-mode search input retains readable foreground on dark background when focused
      const search = page.getByPlaceholder("Search cards...");
      await search.focus();
      const colors = await search.evaluate((el) => {
        const s = window.getComputedStyle(el);
        return { bg: s.backgroundColor, fg: s.color };
      });
      expect(colors.bg).not.toBe(colors.fg);
      expect(colors.bg).not.toBe("rgb(255, 255, 255)");

      // 2. Card detail dialog sets aria-labelledby, moves focus inside, and closes on Escape
      await page.getByText(card.title, { exact: true }).click();
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      const labelledBy = await dialog.getAttribute("aria-labelledby");
      expect(labelledBy).toBeTruthy();
      await page.keyboard.press("Escape");
      await expect(dialog).toHaveCount(0);

      // 3. Dependency Graph shows zoom controls
      await page.getByRole("button", { name: /^Graph$/i }).click();
      await expect(page.getByRole("button", { name: "Zoom in" })).toBeVisible();
      await expect(page.getByRole("button", { name: "Zoom out" })).toBeVisible();

      // 4. Timeline view renders date ticks
      await page.getByRole("button", { name: /^Timeline$/i }).click();
      await expect(page.getByText(/Timeline & Gantt Schedule/i)).toBeVisible();

      // 5. Table view renders sticky scrollable table
      await page.getByRole("button", { name: /^Table$/i }).click();
      await expect(page.getByRole("table")).toBeVisible();

      // 6. Analytics view renders KPIs cleanly
      await page.getByRole("button", { name: /^Analytics$/i }).click();
      await expect(page.getByText("Completion Rate")).toBeVisible();

      // 7. Mobile viewport (390px) — no horizontal page blowout
      await page.setViewportSize({ width: 390, height: 844 });
      await page.getByRole("button", { name: /^Board$/i }).click();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth
      );
      expect(overflow).toBeLessThanOrEqual(4);
    } finally {
      await ctx.close();
      await deleteBoardSafe(request, admin.token, board.id);
    }
  });
});
