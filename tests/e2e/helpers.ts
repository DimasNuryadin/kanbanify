import { APIRequestContext, BrowserContext, expect, Page } from "@playwright/test";

export const WEB_URL = process.env.E2E_BASE_URL || "http://localhost:3005";
export const API_URL = process.env.E2E_API_URL || "http://localhost:8000";

export interface DemoSession {
  token: string;
  user: {
    id: string;
    name: string;
    email: string;
    avatar_url: string | null;
    initials: string;
    color: string;
    default_role: "ADMIN" | "EDITOR" | "VIEWER";
  };
}

const demoSessionCache = new Map<string, DemoSession>();

export async function loginDemo(
  request: APIRequestContext,
  email: string
): Promise<DemoSession> {
  const cached = demoSessionCache.get(email);
  if (cached) return cached;
  const res = await request.post(`${API_URL}/api/v1/auth/login`, {
    data: { email, password: "" },
  });
  expect(res.ok(), `Demo login failed for ${email}: ${res.status()}`).toBeTruthy();
  const session = (await res.json()) as DemoSession;
  demoSessionCache.set(email, session);
  return session;
}

export async function seedSessionInContext(
  context: BrowserContext,
  session: DemoSession
) {
  await context.addInitScript((s: DemoSession) => {
    window.localStorage.setItem("kanbanify_auth_token", s.token);
    window.localStorage.setItem("kanbanify_auth_user", JSON.stringify(s.user));
    window.localStorage.setItem("kanbanify_active_role", s.user.default_role);
  }, session);
}

export async function createIsolatedBoard(
  request: APIRequestContext,
  token: string,
  title: string,
  template_id = "blank"
): Promise<{
  id: string;
  title: string;
  workspace_id: string;
  columns: Array<{ id: string; title: string }>;
}> {
  const res = await request.post(`${API_URL}/api/v1/boards`, {
    headers: { Authorization: `Bearer ${token}` },
    data: { title, template_id, visibility: "WORKSPACE" },
  });
  expect(res.ok(), `Create board failed: ${res.status()}`).toBeTruthy();
  return (await res.json()) as {
    id: string;
    title: string;
    workspace_id: string;
    columns: Array<{ id: string; title: string }>;
  };
}

export async function createCard(
  request: APIRequestContext,
  token: string,
  boardId: string,
  columnId: string,
  payload: Record<string, unknown>
) {
  const res = await request.post(`${API_URL}/api/v1/boards/${boardId}/cards`, {
    headers: { Authorization: `Bearer ${token}` },
    data: {
      column_id: columnId,
      position: "a0",
      ...payload,
    },
  });
  expect(res.ok(), `Create card failed: ${res.status()}`).toBeTruthy();
  return (await res.json()) as {
    id: string;
    title: string;
    board_id: string;
    column_id: string;
  };
}

export async function deleteBoardSafe(
  request: APIRequestContext,
  token: string,
  boardId: string
) {
  await request.delete(`${API_URL}/api/v1/boards/${boardId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export async function openBoard(page: Page, boardId: string) {
  await page.goto(`${WEB_URL}/?boardId=${encodeURIComponent(boardId)}`, {
    waitUntil: "domcontentloaded",
  });
  await expect(page.getByTestId("board-loading-skeleton")).toHaveCount(0);
}
