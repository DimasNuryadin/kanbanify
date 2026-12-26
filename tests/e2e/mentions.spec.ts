import { expect, test } from "@playwright/test";
import {
  createCard,
  createIsolatedBoard,
  deleteBoardSafe,
  loginDemo,
  openBoard,
  seedSessionInContext,
} from "./helpers";

test.describe("QA-03: @mention notifications delivery and deep-link navigation", () => {
  test("Editor mentions @Alex and Alex sees persistent notification that opens card", async ({
    browser,
    request,
  }) => {
    const admin = await loginDemo(request, "alex@kanbanify.dev");
    const editor = await loginDemo(request, "maya@kanbanify.dev");
    const board = await createIsolatedBoard(
      request,
      admin.token,
      `E2E Mentions ${Date.now()}`,
      "blank"
    );
    const card = await createCard(
      request,
      admin.token,
      board.id,
      board.columns[0].id,
      { title: "Review mention alert card" }
    );

    const editorCtx = await browser.newContext();
    const adminCtx = await browser.newContext();
    await seedSessionInContext(editorCtx, editor);
    await seedSessionInContext(adminCtx, admin);

    const editorPage = await editorCtx.newPage();
    const adminPage = await adminCtx.newPage();

    try {
      await openBoard(editorPage, board.id);
      await editorPage.getByText(card.title, { exact: true }).click();
      const dialog = editorPage.getByRole("dialog");
      const commentBox = dialog.getByPlaceholder(/Write a comment/i);
      const marker = `E2E-PING-${Date.now()}`;
      await commentBox.fill(`@Alex please check ${marker}`);
      await dialog.getByRole("button", { name: "Comment", exact: true }).click();
      await expect(dialog.getByText(marker).first()).toBeVisible();

      // Admin opens Notifications dropdown and sees Maya's mention (persists across reload)
      await openBoard(adminPage, board.id);
      await adminPage.reload({ waitUntil: "domcontentloaded" });
      await expect(adminPage.getByTestId("board-loading-skeleton")).toHaveCount(0);
      await adminPage.getByRole("button", { name: "Notifications" }).click();
      const notifBtn = adminPage.getByRole("button", { name: new RegExp(marker) });
      await expect(notifBtn).toBeVisible();

      // Clicking notification opens the referenced card dialog
      await notifBtn.click();
      await expect(adminPage.getByRole("dialog")).toBeVisible();
      await expect(adminPage.getByRole("dialog").getByText(marker).first()).toBeVisible();
    } finally {
      await editorCtx.close();
      await adminCtx.close();
      await deleteBoardSafe(request, admin.token, board.id);
    }
  });
});
