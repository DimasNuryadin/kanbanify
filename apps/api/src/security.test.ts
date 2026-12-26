import assert from "node:assert/strict";
import { AuthSessionResponseSchema, AuthUserSchema } from "@kinetix/contracts";
import { z } from "zod";
import { buildApp } from "./app.js";
import {
  assertSafeWebhookUrl,
  getRequiredSecret,
  isDemoAuthEnabled,
  isPrivateOrReservedIp,
} from "./security.js";

async function runSecurityTests(): Promise<void> {
  console.info("=== Kanbanify Phase 1 Security Regression Suite ===");
  const { app } = await buildApp({ logger: false });

  try {
    // 1. Unauthenticated requests to protected routes must return 401
    for (const [method, url] of [
      ["GET", "/api/v1/auth/me"],
      ["GET", "/api/v1/workspaces"],
      ["GET", "/api/v1/boards"],
      ["POST", "/api/v1/boards"],
    ] as const) {
      const res = await app.inject({ method, url });
      assert.equal(
        res.statusCode,
        401,
        `Unauthenticated ${method} ${url} must return 401, got ${res.statusCode}`
      );
    }
    console.info("[PASS] S1. Unauthenticated protected routes return 401 UNAUTHORIZED");

    // 2. Role override headers (X-Kanbanify-Role / X-Kinetix-Role) without token must return 401
    const spoofNoToken = await app.inject({
      method: "POST",
      url: "/api/v1/boards",
      headers: {
        "x-kanbanify-role": "ADMIN",
        "x-kinetix-role": "ADMIN",
      },
      payload: { title: "Spoofed Board" },
    });
    assert.equal(spoofNoToken.statusCode, 401);
    console.info("[PASS] S2. Role header spoofing without JWT rejected with 401");

    // 3. Substring bearer token forgery must return 401
    for (const forged of ["admin", "alex", "maya", "editor", "elena", "viewer"]) {
      const res = await app.inject({
        method: "GET",
        url: "/api/v1/auth/me",
        headers: { authorization: `Bearer ${forged}` },
      });
      assert.equal(res.statusCode, 401, `Forged bearer '${forged}' must return 401`);
    }
    console.info("[PASS] S3. Substring bearer token aliases rejected with 401");

    // 4. Role header spoofing WITH a valid VIEWER JWT must NOT escalate privileges
    const demoRes = await app.inject({ method: "GET", url: "/api/v1/auth/demo-users" });
    const demos = z.array(AuthUserSchema.extend({ token: z.string() })).parse(demoRes.json());
    const viewerToken = demos.find((u) => u.default_role === "VIEWER")!.token;
    const adminToken = demos.find((u) => u.default_role === "ADMIN")!.token;

    const boardsRes = await app.inject({
      method: "GET",
      url: "/api/v1/boards",
      headers: { authorization: `Bearer ${adminToken}` },
    });
    const boards = boardsRes.json() as Array<{ id: string; columns: Array<{ id: string }> }>;
    const boardId = boards[0]!.id;
    const colId = boards[0]!.columns[0]!.id;

    const escalatedRes = await app.inject({
      method: "POST",
      url: `/api/v1/boards/${boardId}/cards`,
      headers: {
        authorization: `Bearer ${viewerToken}`,
        "x-kanbanify-role": "ADMIN",
        "x-kinetix-role": "ADMIN",
      },
      payload: { column_id: colId, title: "Escalated Card", position: "z0" },
    });
    assert.equal(escalatedRes.statusCode, 403, "VIEWER + X-Kanbanify-Role: ADMIN must still be 403");
    console.info("[PASS] S4. Role header cannot escalate VIEWER JWT to ADMIN (403)");

    // 5. Cross-board private access isolation (IDOR check)
    const regRes = await app.inject({
      method: "POST",
      url: "/api/v1/auth/register",
      payload: {
        name: "Outsider User",
        email: "outsider@kanbanify.test",
        password: "StrongPassword123!",
      },
    });
    assert.equal(regRes.statusCode, 201);
    const outsiderSession = AuthSessionResponseSchema.parse(regRes.json());

    // Admin creates a PRIVATE board (visibility: PRIVATE)
    const privBoardRes = await app.inject({
      method: "POST",
      url: "/api/v1/boards",
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { title: "Secret Private Board" },
    });
    assert.equal(privBoardRes.statusCode, 201);
    const privBoard = privBoardRes.json() as { id: string };

    await app.inject({
      method: "PATCH",
      url: `/api/v1/boards/${privBoard.id}`,
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { visibility: "PRIVATE" },
    });

    const outsiderRead = await app.inject({
      method: "GET",
      url: `/api/v1/boards/${privBoard.id}`,
      headers: { authorization: `Bearer ${outsiderSession.token}` },
    });
    assert.equal(outsiderRead.statusCode, 403, "Non-member reading PRIVATE board must return 403");
    console.info("[PASS] S5. Private board isolation blocks non-member access (403)");

    // 6. SSRF IP & URL blocking
    for (const privateIp of ["127.0.0.1", "10.0.0.1", "172.16.0.5", "192.168.1.1", "169.254.169.254", "::1", "fc00::1"]) {
      assert.equal(isPrivateOrReservedIp(privateIp), true, `${privateIp} must be detected as private/reserved`);
    }
    for (const ssrfUrl of [
      "http://127.0.0.1:8000/secret",
      "http://169.254.169.254/latest/meta-data/",
      "http://localhost:3000/admin",
      "http://10.0.0.5/internal",
      "ftp://example.com/file",
    ]) {
      await assert.rejects(() => assertSafeWebhookUrl(ssrfUrl), /not allowed|cannot target/i);
    }
    console.info("[PASS] S6. SSRF URL & private/metadata IP blocking verified");

    // 7. Production secret & demo-auth enforcement
    const prevNodeEnv = process.env.NODE_ENV;
    try {
      process.env.NODE_ENV = "production";
      assert.equal(isDemoAuthEnabled(), false, "Demo auth must be disabled in production");
      assert.throws(() => getRequiredSecret("UNSET_PROD_SECRET_TEST", "dev_default"));
    } finally {
      process.env.NODE_ENV = prevNodeEnv;
    }
    console.info("[PASS] S7. Production secret & demo-auth guardrails verified");

    // 8. Admin User Management & Workspace Editor onboarding
    const editorCreateOnWorkspace = await app.inject({
      method: "POST",
      url: `/api/v1/boards/${boardId}/cards`,
      headers: { authorization: `Bearer ${outsiderSession.token}` },
      payload: { column_id: colId, title: "New Employee Onboarding Card", position: "z9" },
    });
    assert.equal(editorCreateOnWorkspace.statusCode, 201, "Registered EDITOR must be able to create cards on WORKSPACE board");

    const nonAdminListUsers = await app.inject({
      method: "GET",
      url: "/api/v1/users",
      headers: { authorization: `Bearer ${outsiderSession.token}` },
    });
    assert.equal(nonAdminListUsers.statusCode, 403);

    const adminListUsers = await app.inject({
      method: "GET",
      url: "/api/v1/users",
      headers: { authorization: `Bearer ${adminToken}` },
    });
    assert.equal(adminListUsers.statusCode, 200);
    const listedUsers = adminListUsers.json() as Array<{ id: string }>;
    assert.ok(listedUsers.some((u) => u.id === outsiderSession.user.id));

    const nonAdminRoleUpdate = await app.inject({
      method: "PATCH",
      url: `/api/v1/users/${outsiderSession.user.id}/role`,
      headers: { authorization: `Bearer ${outsiderSession.token}` },
      payload: { role: "ADMIN" },
    });
    assert.equal(nonAdminRoleUpdate.statusCode, 403);

    const adminRoleUpdate = await app.inject({
      method: "PATCH",
      url: `/api/v1/users/${outsiderSession.user.id}/role`,
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { role: "VIEWER" },
    });
    assert.equal(adminRoleUpdate.statusCode, 200);
    assert.equal((adminRoleUpdate.json() as { default_role: string }).default_role, "VIEWER");

    const adminDelUser = await app.inject({
      method: "DELETE",
      url: `/api/v1/users/${outsiderSession.user.id}`,
      headers: { authorization: `Bearer ${adminToken}` },
    });
    assert.equal(adminDelUser.statusCode, 200);
    console.info("[PASS] S8. Workspace EDITOR onboarding & ADMIN user management (GET/PATCH/DELETE /api/v1/users) verified");

    console.info("=== ALL PHASE 1 SECURITY REGRESSION TESTS PASSED ===");
  } finally {
    await app.close();
  }
}

runSecurityTests().catch((err) => {
  console.error("[SECURITY TEST FAILED]", err);
  process.exit(1);
});
