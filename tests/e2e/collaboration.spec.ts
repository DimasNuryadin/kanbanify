import { expect, test } from "@playwright/test";
import {
  createCard,
  createIsolatedBoard,
  deleteBoardSafe,
  loginDemo,
  openBoard,
  seedSessionInContext,
} from "./helpers";

test.describe("QA-02: Realtime sync across isolated Admin and Editor contexts", () => {
  test("card created by Editor appears for Admin without manual reload", async ({
    browser,
    request,
  }) => {
    const admin = await loginDemo(request, "alex@kanbanify.dev");
    const editor = await loginDemo(request, "maya@kanbanify.dev");
    const board = await createIsolatedBoard(
      request,
      admin.token,
      `E2E Collab ${Date.now()}`,
      "blank"
    );

    const adminCtx = await browser.newContext();
    const editorCtx = await browser.newContext();
    await seedSessionInContext(adminCtx, admin);
    await seedSessionInContext(editorCtx, editor);

    const adminPage = await adminCtx.newPage();
    const editorPage = await editorCtx.newPage();

    try {
      await Promise.all([
        openBoard(adminPage, board.id),
        openBoard(editorPage, board.id),
      ]);

      const syncedTitle = `Live Sync Card ${Date.now()}`;
      await createCard(request, editor.token, board.id, board.columns[0].id, {
        title: syncedTitle,
      });

      // Admin should receive the card via WebSocket (or polling fallback) with zero reload
      await expect(adminPage.getByText(syncedTitle)).toBeVisible({ timeout: 10_000 });
      await expect(editorPage.getByText(syncedTitle)).toBeVisible({ timeout: 10_000 });
    } finally {
      await adminCtx.close();
      await editorCtx.close();
      await deleteBoardSafe(request, admin.token, board.id);
    }
  });
});
