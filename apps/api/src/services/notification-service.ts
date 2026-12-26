import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import type {
  AuthUser,
  Board,
  Card,
  Notification,
  NotificationType,
} from "@kanbanify/contracts";

function getPersistenceFile(): string {
  const dir = process.env.UPLOAD_DIR || path.resolve(process.cwd(), "uploads");
  return path.join(dir, ".notifications.json");
}

export class NotificationService {
  private readonly byUser = new Map<string, Notification[]>();
  private readonly cardSubscriptions = new Map<string, Set<string>>();
  private readonly sentReminderKeys = new Set<string>();
  private readonly persistPath: string;

  constructor(persistPath?: string) {
    this.persistPath = persistPath ?? getPersistenceFile();
    this.loadFromDisk();
  }

  private loadFromDisk(): void {
    try {
      if (!existsSync(this.persistPath)) return;
      const raw = JSON.parse(readFileSync(this.persistPath, "utf8")) as {
        byUser?: Record<string, Notification[]>;
      };
      if (raw?.byUser && typeof raw.byUser === "object") {
        for (const [uid, items] of Object.entries(raw.byUser)) {
          if (Array.isArray(items)) {
            this.byUser.set(uid, items.slice(0, 100));
          }
        }
      }
    } catch {
      // Safe fallback to in-memory only
    }
  }

  private saveToDisk(): void {
    try {
      const dir = path.dirname(this.persistPath);
      if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
      const obj: Record<string, Notification[]> = {};
      for (const [uid, items] of this.byUser.entries()) {
        obj[uid] = items.slice(0, 100);
      }
      writeFileSync(this.persistPath, JSON.stringify({ byUser: obj }), "utf8");
    } catch {
      // Safe fallback if filesystem is read-only
    }
  }

  public listForUser(userId: string): Notification[] {
    return (this.byUser.get(userId) ?? []).slice(0, 100);
  }

  public push(params: {
    user_id: string;
    board_id: string;
    card_id?: string | null;
    type: NotificationType;
    title: string;
    message: string;
  }): Notification {
    const item: Notification = {
      id: randomUUID(),
      user_id: params.user_id,
      board_id: params.board_id,
      card_id: params.card_id ?? null,
      type: params.type,
      title: params.title.slice(0, 200),
      message: params.message.slice(0, 500),
      is_read: false,
      created_at: new Date().toISOString(),
    };
    const list = this.byUser.get(params.user_id) ?? [];
    list.unshift(item);
    if (list.length > 100) list.length = 100;
    this.byUser.set(params.user_id, list);
    this.saveToDisk();
    return item;
  }

  public markRead(userId: string, notificationId: string): boolean {
    const list = this.byUser.get(userId);
    if (!list) return false;
    const item = list.find((n) => n.id === notificationId);
    if (!item) return false;
    item.is_read = true;
    this.saveToDisk();
    return true;
  }

  public markAllRead(userId: string): number {
    const list = this.byUser.get(userId) ?? [];
    let count = 0;
    for (const n of list) {
      if (!n.is_read) {
        n.is_read = true;
        count += 1;
      }
    }
    if (count > 0) this.saveToDisk();
    return count;
  }

  public toggleCardSubscription(
    cardId: string,
    userId: string
  ): { subscribed: boolean; subscribersCount: number } {
    let subs = this.cardSubscriptions.get(cardId);
    if (!subs) {
      subs = new Set<string>();
      this.cardSubscriptions.set(cardId, subs);
    }
    if (subs.has(userId)) {
      subs.delete(userId);
      return { subscribed: false, subscribersCount: subs.size };
    }
    subs.add(userId);
    return { subscribed: true, subscribersCount: subs.size };
  }

  public getCardSubscribers(cardId: string): string[] {
    return Array.from(this.cardSubscriptions.get(cardId) ?? []);
  }

  /**
   * Parses @mentions and explicit mentionedUserIds against board members and notifies mentioned users.
   */
  public notifyMentions(params: {
    board: Board;
    card: Card;
    author: AuthUser;
    commentContent: string;
    mentionedUserIds?: string[];
  }): Notification[] {
    const lower = params.commentContent.toLowerCase();
    const explicitIds = new Set(params.mentionedUserIds ?? []);
    const notifiedIds = new Set<string>();
    const created: Notification[] = [];

    for (const member of params.board.members) {
      if (member.id === params.author.id || notifiedIds.has(member.id)) continue;
      const firstToken = member.name.split(/\s+/)[0]?.toLowerCase() ?? "";
      const fullHandle = `@${member.name.toLowerCase()}`;
      const firstHandle = firstToken ? `@${firstToken}` : "";
      const emailHandle = `@${member.email.toLowerCase()}`;

      const isExplicit = explicitIds.has(member.id);
      const isTextMatch =
        lower.includes(fullHandle) ||
        (firstHandle && lower.includes(firstHandle)) ||
        lower.includes(emailHandle);

      if (isExplicit || isTextMatch) {
        notifiedIds.add(member.id);
        created.push(
          this.push({
            user_id: member.id,
            board_id: params.board.id,
            card_id: params.card.id,
            type: "MENTION",
            title: `${params.author.name} mentioned you`,
            message: `On "${params.card.title}": ${params.commentContent.slice(0, 140)}`,
          })
        );
      }
    }
    return created;
  }

  /**
   * Scans board cards for upcoming (<=48h) or overdue due dates and notifies subscribers/assignees.
   */
  public sweepDueDateReminders(board: Board, nowMs = Date.now()): Notification[] {
    const created: Notification[] = [];
    const dayKey = new Date(nowMs).toISOString().slice(0, 10);
    const soonWindowMs = 48 * 60 * 60 * 1000;

    for (const card of board.cards) {
      if (card.is_archived || card.is_due_complete || !card.due_date) continue;
      const dueMs = new Date(card.due_date).getTime();
      if (Number.isNaN(dueMs)) continue;

      let kind: "OVERDUE" | "DUE_SOON" | null = null;
      if (dueMs < nowMs) kind = "OVERDUE";
      else if (dueMs - nowMs <= soonWindowMs) kind = "DUE_SOON";
      if (!kind) continue;

      const recipients = new Set<string>([
        ...card.member_ids,
        ...this.getCardSubscribers(card.id),
      ]);

      for (const userId of recipients) {
        const dedupeKey = `${dayKey}:${kind}:${card.id}:${userId}`;
        if (this.sentReminderKeys.has(dedupeKey)) continue;
        this.sentReminderKeys.add(dedupeKey);

        created.push(
          this.push({
            user_id: userId,
            board_id: board.id,
            card_id: card.id,
            type: kind,
            title:
              kind === "OVERDUE"
                ? `Overdue: ${card.title}`
                : `Due soon: ${card.title}`,
            message:
              kind === "OVERDUE"
                ? `Card "${card.title}" is past its due date.`
                : `Card "${card.title}" is due within 48 hours.`,
          })
        );
      }
    }
    return created;
  }
}

export function buildBoardIcsCalendar(board: Board): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Kanbanify//Board Calendar//EN",
    `X-WR-CALNAME:${board.title.replace(/[\r\n]/g, " ")}`,
  ];

  for (const card of board.cards) {
    if (card.is_archived || !card.due_date) continue;
    const due = new Date(card.due_date);
    if (Number.isNaN(due.getTime())) continue;
    const dtStamp = due.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
    const summary = card.title.replace(/[\r\n,;]/g, " ");
    const desc = card.description.replace(/[\r\n]/g, " ").slice(0, 300);
    lines.push(
      "BEGIN:VEVENT",
      `UID:${card.id}@kanbanify`,
      `DTSTAMP:${dtStamp}`,
      `DTSTART:${dtStamp}`,
      `SUMMARY:${summary}`,
      `DESCRIPTION:${desc}`,
      "END:VEVENT"
    );
  }

  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}
