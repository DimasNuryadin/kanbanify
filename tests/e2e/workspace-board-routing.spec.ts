import { expect, test } from "@playwright/test";
import {
  createIsolatedBoard,
  deleteBoardSafe,
  loginDemo,
  openBoard,
  seedSessionInContext,
} from "./helpers";

test.describe("QA-05 & QA-07: Blank board 3-list template & URL sync", () => {
  test("Blank Board creates exact 3 lists matching preview and board switching syncs URL", async ({
    browser,
    request,
  }) => {
    const admin = await loginDemo(request, "alex@kanbanify.dev");
    const blankBoard = await createIsolatedBoard(
      request,
      admin.token,
      `E2E Blank ${Date.now()}`,
      "blank"
    );
    const kanbanBoard = await createIsolatedBoard(
      request,
      admin.token,
      `E2E Kanban ${Date.now()}`,
      "kanban-default"
    );

    const ctx = await browser.newContext();
    await seedSessionInContext(ctx, admin);
    const page = await ctx.newPage();

    try {
      expect(blankBoard.columns.map((c) => c.title)).toEqual([
        "To Do",
        "In Progress",
        "Done",
      ]);
      expect(kanbanBoard.columns.map((c) => c.title)).toEqual([
        "Backlog",
        "In Progress",
        "Review",
        "Done",
      ]);

      await openBoard(page, blankBoard.id);
      await expect(page.getByText("To Do", { exact: true }).first()).toBeVisible();
      await expect(page.getByText("In Progress", { exact: true }).first()).toBeVisible();
      await expect(page.getByText("Done", { exact: true }).first()).toBeVisible();

      // Switch to second board via sidebar and verify URL boardId updates
      const sidebarItem = page.getByRole("button", { name: new RegExp(kanbanBoard.title) });
      await expect(sidebarItem).toBeVisible();
      await sidebarItem.click();
      await expect(page).toHaveURL(new RegExp(`boardId=${kanbanBoard.id}`));
    } finally {
      await ctx.close();
      await deleteBoardSafe(request, admin.token, blankBoard.id);
      await deleteBoardSafe(request, admin.token, kanbanBoard.id);
    }
  });
});
