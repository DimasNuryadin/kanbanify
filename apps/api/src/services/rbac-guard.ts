import type { FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import type { AuthUser, Board, BoardRole } from "@kanbanify/contracts";
import type { AuthService } from "./auth-service.js";
import type { StorageRepository } from "../db/repository.js";

const uuidCheck = z.string().uuid();

declare module "fastify" {
  interface FastifyRequest {
    user?: AuthUser;
    role?: BoardRole;
  }
}

export async function authenticateRequest(
  req: FastifyRequest,
  authService: AuthService
): Promise<{ user: AuthUser; role: BoardRole } | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return null;
  }
  const token = authHeader.slice(7).trim();
  if (!token) return null;

  const user = await authService.resolveUserFromToken(token);
  if (!user) return null;

  return { user, role: user.default_role };
}

function sendUnauthorized(reply: FastifyReply, message = "Authentication required") {
  return reply.status(401).send({
    error: {
      code: "UNAUTHORIZED",
      message,
      details: {},
    },
  });
}

function sendForbidden(
  reply: FastifyReply,
  role: BoardRole,
  allowedRoles: BoardRole[],
  message?: string
) {
  const required = allowedRoles.includes("VIEWER")
    ? "VIEWER"
    : allowedRoles.includes("EDITOR")
    ? "EDITOR"
    : "ADMIN";

  return reply.status(403).send({
    error: {
      code: "FORBIDDEN",
      message:
        message ??
        (role === "VIEWER"
          ? "Viewer role has read-only access and cannot modify board content."
          : `${required} role required to perform this action.`),
      details: {
        required_role: required,
        current_role: role,
      },
    },
  });
}

export function requireAuth(authService: AuthService) {
  return async (req: FastifyRequest, reply: FastifyReply) => {
    const resolved = await authenticateRequest(req, authService);
    if (!resolved) {
      return sendUnauthorized(reply, "Invalid, expired, or missing authorization token");
    }
    req.user = resolved.user;
    req.role = resolved.role;
  };
}

export function requireRole(allowedRoles: BoardRole[], authService: AuthService) {
  return async (req: FastifyRequest, reply: FastifyReply) => {
    const resolved = await authenticateRequest(req, authService);
    if (!resolved) {
      return sendUnauthorized(reply, "Invalid, expired, or missing authorization token");
    }

    req.user = resolved.user;
    req.role = resolved.role;

    if (!allowedRoles.includes(resolved.role)) {
      return sendForbidden(reply, resolved.role, allowedRoles);
    }
  };
}

export function resolveUserBoardRole(board: Board, user: AuthUser): BoardRole | null {
  const emailLower = user.email.toLowerCase();
  const member = board.members.find(
    (m) => m.id === user.id || m.email.toLowerCase() === emailLower
  );
  if (member) {
    return member.role;
  }
  if (board.visibility === "PUBLIC_READ") {
    return "VIEWER";
  }
  if (board.visibility === "WORKSPACE") {
    // Workspace-visible boards allow workspace Editors/Admins to collaborate; Viewers stay read-only
    return user.default_role === "VIEWER" ? "VIEWER" : "EDITOR";
  }
  return null;
}

export function requireBoardAccess(
  allowedRoles: BoardRole[],
  authService: AuthService,
  repository: StorageRepository
) {
  return async (req: FastifyRequest, reply: FastifyReply) => {
    const resolved = await authenticateRequest(req, authService);
    if (!resolved) {
      return sendUnauthorized(reply, "Invalid, expired, or missing authorization token");
    }
    req.user = resolved.user;

    const params = (req.params ?? {}) as Record<string, string | undefined>;
    let board: Board | null = null;
    if (params.boardId && uuidCheck.safeParse(params.boardId).success) {
      board = await repository.getBoardById(params.boardId);
    } else if (params.columnId && uuidCheck.safeParse(params.columnId).success) {
      const col = await repository.getColumnById(params.columnId);
      if (col) board = await repository.getBoardById(col.board_id);
    } else if (params.cardId && uuidCheck.safeParse(params.cardId).success) {
      const card = await repository.getCardById(params.cardId);
      if (card) board = await repository.getBoardById(card.board_id);
    } else if (params.ruleId) {
      const boards = await repository.listBoards();
      board =
        boards.find((b) =>
          (b.automation_rules ?? []).some((r) => r.id === params.ruleId)
        ) ?? null;
    } else if (params.webhookId) {
      const wh = await repository.getWebhookById(params.webhookId);
      if (wh) board = await repository.getBoardById(wh.boardId);
    } else if (params.fieldId) {
      const boards = await repository.listBoards();
      board =
        boards.find((b) =>
          (b.custom_fields ?? []).some((f) => f.id === params.fieldId)
        ) ?? null;
    } else if (params.itemId) {
      const found = await repository.findRetroItemById(params.itemId);
      if (found) board = found.board;
    }

    // If resource doesn't exist, let the route handler return 404 RESOURCE_NOT_FOUND
    if (!board) {
      req.role = resolved.role;
      return;
    }

    const effectiveRole = resolveUserBoardRole(board, resolved.user);
    if (!effectiveRole) {
      return sendForbidden(
        reply,
        "VIEWER",
        allowedRoles,
        "You do not have membership access to this private board."
      );
    }

    req.role = effectiveRole;
    if (!allowedRoles.includes(effectiveRole)) {
      return sendForbidden(reply, effectiveRole, allowedRoles);
    }
  };
}
