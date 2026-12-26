import assert from "node:assert/strict";
import { AuthUserSchema, BoardSchema, CardSchema, NotificationSchema } from "@kanbanify/contracts";
import { z } from "zod";
import { buildApp } from "./app.js";

async function runPhase3Tests(): Promise<void> {
  console.info("=== Kanbanify Phase 3 Core Functionality Test Suite ===");
  const { app } = await buildApp({ logger: false });

  try {
    const demoRes = await app.inject({ method: "GET", url: "/api/v1/auth/demo-users" });
    const demos = z.array(AuthUserSchema.extend({ token: z.string() })).parse(demoRes.json());
    const admin = demos.find((u) => u.default_role === "ADMIN")!;
    const editor = demos.find((u) => u.default_role === "EDITOR")!;
    const authHeader = { authorization: `Bearer ${admin.token}` };

    const boardsRes = await app.inject({
      method: "GET",
      url: "/api/v1/boards",
      headers: authHeader,
    });
    const boards = z.array(BoardSchema).parse(boardsRes.json());
    const board = boards[0]!;
    const card = board.cards[0]!;

    // 1. Attachment upload, download, MIME validation & delete
    const badMimeRes = await app.inject({
      method: "POST",
      url: `/api/v1/cards/${card.id}/attachments`,
      headers: authHeader,
      payload: {
        name: "payload.exe",
        mime_type: "application/x-msdownload",
        content_base64: Buffer.from("MZ").toString("base64"),
      },
    });
    assert.equal(badMimeRes.statusCode, 400);

    const uploadRes = await app.inject({
      method: "POST",
      url: `/api/v1/cards/${card.id}/attachments`,
      headers: authHeader,
      payload: {
        name: "spec.txt",
        mime_type: "text/plain",
        content_base64: Buffer.from("Kanbanify Phase 3 Spec").toString("base64"),
      },
    });
    assert.equal(uploadRes.statusCode, 201);
    const uploaded = uploadRes.json() as { id: string; url: string };

    const downloadRes = await app.inject({
      method: "GET",
      url: uploaded.url,
      headers: authHeader,
    });
    assert.equal(downloadRes.statusCode, 200);
    assert.equal(downloadRes.body, "Kanbanify Phase 3 Spec");

    const delAttRes = await app.inject({
      method: "DELETE",
      url: `/api/v1/cards/${card.id}/attachments/${uploaded.id}`,
      headers: authHeader,
    });
    assert.equal(delAttRes.statusCode, 200);
    console.info("[PASS] P3-1. Attachment upload, MIME validation, download & delete verified");

    // 2. @mention notification & read flow
    const mentionCommentRes = await app.inject({
      method: "POST",
      url: `/api/v1/cards/${card.id}/comments`,
      headers: authHeader,
      payload: { content: "Hey @Maya please review this card!" },
    });
    assert.equal(mentionCommentRes.statusCode, 201);

    const editorNotifsRes = await app.inject({
      method: "GET",
      url: "/api/v1/notifications",
      headers: { authorization: `Bearer ${editor.token}` },
    });
    assert.equal(editorNotifsRes.statusCode, 200);
    const editorNotifs = z.array(NotificationSchema).parse(editorNotifsRes.json());
    assert.ok(editorNotifs.some((n) => n.type === "MENTION" && !n.is_read));

    const readAllRes = await app.inject({
      method: "POST",
      url: "/api/v1/notifications/read-all",
      headers: { authorization: `Bearer ${editor.token}` },
    });
    assert.equal(readAllRes.statusCode, 200);
    console.info("[PASS] P3-2. @mention parsing, notification inbox & mark-all-read verified");

    // 3. Per-user card subscription & due-date reminders
    const subRes = await app.inject({
      method: "POST",
      url: `/api/v1/cards/${card.id}/subscribe`,
      headers: { authorization: `Bearer ${editor.token}` },
    });
    assert.equal(subRes.statusCode, 200);
    assert.equal((subRes.json() as { subscribed: boolean }).subscribed, true);

    const remRes = await app.inject({
      method: "POST",
      url: `/api/v1/boards/${board.id}/reminders/check`,
      headers: authHeader,
    });
    assert.equal(remRes.statusCode, 200);
    console.info("[PASS] P3-3. Card subscription & due-date reminder sweep verified");

    // 4. Cross-board move & bulk card action
    const targetBoardRes = await app.inject({
      method: "POST",
      url: "/api/v1/boards",
      headers: authHeader,
      payload: { title: "Cross-Board Target" },
    });
    assert.equal(targetBoardRes.statusCode, 201);
    const targetBoard = BoardSchema.parse(targetBoardRes.json());

    const moveBoardRes = await app.inject({
      method: "POST",
      url: `/api/v1/cards/${card.id}/move-to-board`,
      headers: authHeader,
      payload: {
        target_board_id: targetBoard.id,
        target_column_id: targetBoard.columns[0]!.id,
      },
    });
    assert.equal(moveBoardRes.statusCode, 200);
    const movedCard = CardSchema.parse(moveBoardRes.json());
    assert.equal(movedCard.board_id, targetBoard.id);

    const bulkRes = await app.inject({
      method: "POST",
      url: `/api/v1/boards/${targetBoard.id}/cards/bulk`,
      headers: authHeader,
      payload: {
        card_ids: [movedCard.id],
        action: "SET_PRIORITY",
        priority: "URGENT",
      },
    });
    assert.equal(bulkRes.statusCode, 200);
    assert.equal((bulkRes.json() as { updated_count: number }).updated_count, 1);
    console.info("[PASS] P3-4. Cross-board card move & bulk card action verified");

    // 5. Scheduled/due automation & execution history
    const schedRuleRes = await app.inject({
      method: "POST",
      url: `/api/v1/boards/${targetBoard.id}/automations`,
      headers: authHeader,
      payload: {
        name: "Daily Priority Check",
        description: "Runs daily on active cards",
        is_enabled: true,
        trigger: { type: "SCHEDULED_DAILY", column_id: null, column_title_match: null, priority: null, label_id: null },
        actions: [{ type: "SET_PRIORITY", priority: "HIGH", member_id: null, label_id: null, target_column_id: null, checklist_title: null, checklist_items: null, comment_text: null, due_complete_value: null }],
      },
    });
    assert.equal(schedRuleRes.statusCode, 201);

    const runSchedRes = await app.inject({
      method: "POST",
      url: `/api/v1/boards/${targetBoard.id}/automations/run-scheduled`,
      headers: authHeader,
    });
    assert.equal(runSchedRes.statusCode, 200);
    assert.ok((runSchedRes.json() as { executed_count: number }).executed_count >= 1);

    const histRes = await app.inject({
      method: "GET",
      url: `/api/v1/boards/${targetBoard.id}/automations/history`,
      headers: authHeader,
    });
    assert.equal(histRes.statusCode, 200);
    assert.ok((histRes.json() as unknown[]).length >= 1);
    console.info("[PASS] P3-5. Scheduled automation runner & execution history verified");

    // 6. Complete Trello JSON import (comments, attachments, custom fields) & iCal export
    const trelloRes = await app.inject({
      method: "POST",
      url: "/api/v1/boards/import",
      headers: authHeader,
      payload: {
        name: "Full Trello Migration",
        lists: [{ id: "l1", name: "Backlog", closed: false, pos: 1 }],
        customFields: [{ id: "cf1", name: "Sprint", type: "text" }],
        cards: [
          {
            id: "c1",
            idList: "l1",
            name: "Migrated Card",
            due: "2026-12-30T12:00:00.000Z",
            attachments: [{ name: "RFC", url: "https://example.com/rfc.pdf", mimeType: "application/pdf", bytes: 2048 }],
            customFieldItems: [{ idCustomField: "cf1", value: { text: "S14" } }],
          },
        ],
        actions: [
          {
            type: "commentCard",
            date: "2026-12-20T10:00:00.000Z",
            memberCreator: { fullName: "Trello Alice" },
            data: { card: { id: "c1" }, text: "Imported comment!" },
          },
        ],
      },
    });
    assert.equal(trelloRes.statusCode, 201);
    const imported = trelloRes.json() as { board: { id: string; custom_fields: unknown[]; cards: Array<{ comments: unknown[]; attachments: unknown[]; custom_field_values: unknown[] }> } };
    assert.equal(imported.board.custom_fields.length, 1);
    assert.equal(imported.board.cards[0]!.comments.length, 1);
    assert.equal(imported.board.cards[0]!.attachments.length, 1);
    assert.equal(imported.board.cards[0]!.custom_field_values.length, 1);

    const icsRes = await app.inject({
      method: "GET",
      url: `/api/v1/boards/${imported.board.id}/calendar.ics`,
      headers: authHeader,
    });
    assert.equal(icsRes.statusCode, 200);
    assert.ok(icsRes.body.includes("BEGIN:VCALENDAR") && icsRes.body.includes("Migrated Card"));
    console.info("[PASS] P3-6. Full Trello JSON import (comments/attachments/custom fields) & iCal .ics export verified");

    console.info("=== ALL PHASE 3 CORE FUNCTIONALITY TESTS PASSED ===");
  } finally {
    await app.close();
  }
}

runPhase3Tests().catch((err) => {
  console.error("[PHASE 3 TEST FAILED]", err);
  process.exit(1);
});
