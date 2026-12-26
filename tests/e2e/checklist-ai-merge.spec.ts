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

test.describe("QA-01: Non-destructive AI Smart Enrich proposal & merge", () => {
  test("preview, cancel, selective apply preserves manual checklist, and undo restores", async ({
    browser,
    request,
  }) => {
    const admin = await loginDemo(request, "alex@kanbanify.dev");
    const board = await createIsolatedBoard(
      request,
      admin.token,
      `E2E AI Merge ${Date.now()}`,
      "blank"
    );

    const card = await createCard(
      request,
      admin.token,
      board.id,
      board.columns[0].id,
      {
        title: "Build secure auth refresh flow",
        description: "Original manual spec",
        story_points: 3,
        priority: "MEDIUM",
        checklists: [
          {
            id: "cl-manual-1",
            title: "Manual Verification",
            position: "a0",
            items: [
              {
                id: "item-manual-1",
                title: "Verify token rotation",
                is_completed: true,
                position: "a0",
              },
            ],
          },
        ],
      }
    );

    const context = await browser.newContext();
    await seedSessionInContext(context, admin);
    const page = await context.newPage();

    try {
      await openBoard(page, board.id);
      await page.getByText(card.title, { exact: true }).click();
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      await expect(dialog.getByText("Manual Verification")).toBeVisible();
      await expect(dialog.getByText("Verify token rotation")).toBeVisible();

      // 1. Trigger preview (dry_run) — must show proposal panel without mutating
      await dialog.getByRole("button", { name: "AI Smart Enrich" }).click();
      const proposal = dialog.getByTestId("ai-proposal-panel");
      await expect(proposal).toBeVisible();

      // Confirm backend was NOT mutated during preview
      const afterPreviewRes = await request.get(`${API_URL}/api/v1/cards/${card.id}`, {
        headers: { Authorization: `Bearer ${admin.token}` },
      });
      const afterPreview = await afterPreviewRes.json();
      expect(afterPreview.checklists).toHaveLength(1);
      expect(afterPreview.description).toBe("Original manual spec");
      expect(afterPreview.story_points).toBe(3);

      // 2. Cancel proposal — zero change
      await proposal.getByRole("button", { name: "Cancel" }).click();
      await expect(proposal).toHaveCount(0);

      // 3. Re-open proposal and apply with default (append checklists ONLY, keep metadata)
      await dialog.getByRole("button", { name: "AI Smart Enrich" }).click();
      await expect(proposal).toBeVisible();
      await proposal.getByRole("button", { name: "Apply Selected" }).click();
      await expect(proposal).toHaveCount(0);

      // Manual checklist & checked item MUST survive
      await expect(dialog.getByText("Manual Verification")).toBeVisible();
      await expect(dialog.getByText("Verify token rotation")).toBeVisible();

      const afterApplyRes = await request.get(`${API_URL}/api/v1/cards/${card.id}`, {
        headers: { Authorization: `Bearer ${admin.token}` },
      });
      const afterApply = await afterApplyRes.json();
      const manualCl = afterApply.checklists.find(
        (c: { title: string }) => c.title === "Manual Verification"
      );
      expect(manualCl).toBeTruthy();
      expect(manualCl.items[0].title).toBe("Verify token rotation");
      expect(manualCl.items[0].is_completed).toBe(true);
      expect(afterApply.checklists.length).toBeGreaterThan(1);
      expect(afterApply.description).toBe("Original manual spec");
      expect(afterApply.story_points).toBe(3);
      expect(afterApply.priority).toBe("MEDIUM");

      // 4. Undo restores exact pre-AI checklist count
      await dialog.getByRole("button", { name: "Undo last AI Enrich" }).click();
      await expect
        .poll(async () => {
          const r = await request.get(`${API_URL}/api/v1/cards/${card.id}`, {
            headers: { Authorization: `Bearer ${admin.token}` },
          });
          const data = await r.json();
          return data.checklists.length;
        })
        .toBe(1);
    } finally {
      await context.close();
      await deleteBoardSafe(request, admin.token, board.id);
    }
  });
});
