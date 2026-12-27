import { expect, test } from "@playwright/test";
import {
  API_URL,
  createCard,
  createIsolatedBoard,
  deleteBoardSafe,
  loginDemo,
  openBoard,
  seedSessionInContext,
} from "./helpers";

test.describe("QA-04 & QA-08: Audit actor accuracy & Viewer Pomodoro RBAC", () => {
  test("mutations by Maya Lin record Maya Lin in board activity log", async ({
    request,
  }) => {
    const admin = await loginDemo(request, "alex@kanbanify.dev");
    const editor = await loginDemo(request, "maya@kanbanify.dev");
    const board = await createIsolatedBoard(
      request,
      admin.token,
      `E2E Audit ${Date.now()}`,
      "blank"
    );

    try {
      const card = await createCard(
        request,
        editor.token,
        board.id,
        board.columns[0].id,
        { title: "Maya audited task" }
      );
      expect(card.id).toBeTruthy();

      const boardRes = await request.get(`${API_URL}/api/v1/boards/${board.id}`, {
        headers: { Authorization: `Bearer ${admin.token}` },
      });
      const fullBoard = await boardRes.json();
      const createdActivity = fullBoard.activities.find(
        (a: { card_id: string | null; action_type: string }) =>
          a.card_id === card.id && a.action_type === "CARD_CREATED"
      );
      expect(createdActivity, "Expected CARD_CREATED activity").toBeTruthy();
      expect(createdActivity.actor_name).toBe("Maya Lin");
    } finally {
      await deleteBoardSafe(request, admin.token, board.id);
    }
  });

  test("Viewer cannot see Start Pomodoro on Card or Focus Timer controls", async ({
    browser,
    request,
  }) => {
    const admin = await loginDemo(request, "alex@kanbanify.dev");
    const viewer = await loginDemo(request, "elena@kanbanify.dev");
    const board = await createIsolatedBoard(
      request,
      admin.token,
      `E2E Viewer RBAC ${Date.now()}`,
      "blank"
    );
    const card = await createCard(
      request,
      admin.token,
      board.id,
      board.columns[0].id,
      { title: "Read-only viewer card" }
    );

    const viewerCtx = await browser.newContext();
    await seedSessionInContext(viewerCtx, viewer);
    const page = await viewerCtx.newPage();

    try {
      await openBoard(page, board.id);
      await page.getByText(card.title, { exact: true }).click();
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      await expect(dialog.getByText(/Viewer Mode \(Read-Only\)/i)).toBeVisible();
      await expect(
        dialog.getByRole("button", { name: /Start Pomodoro on Card/i })
      ).toHaveCount(0);
      await expect(
        dialog.getByRole("button", { name: /Focus Timer/i })
      ).toHaveCount(0);
      await expect(
        dialog.getByRole("button", { name: /AI Smart Enrich/i })
      ).toHaveCount(0);
    } finally {
      await viewerCtx.close();
      await deleteBoardSafe(request, admin.token, board.id);
    }
  });
});
