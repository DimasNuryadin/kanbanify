"use client";

import React, { useMemo } from "react";
import { CalendarClock, CheckCircle2, Clock, Flag } from "lucide-react";
import type { Card } from "@kanbanify/contracts";
import { useWorkspaceStore } from "@/store/workspace-store";

interface TimelineViewProps {
  filteredCards: Card[];
}

export function TimelineView({ filteredCards }: TimelineViewProps) {
  const board = useWorkspaceStore((s) => s.board);
  const setSelectedCardId = useWorkspaceStore((s) => s.setSelectedCardId);

  const scheduledCards = useMemo(() => {
    return filteredCards
      .filter((c) => !c.is_archived && (c.start_date || c.due_date))
      .map((card) => {
        const end = card.due_date
          ? new Date(card.due_date)
          : new Date(new Date(card.start_date!).getTime() + 3 * 86400000);
        const start = card.start_date
          ? new Date(card.start_date)
          : new Date(end.getTime() - 3 * 86400000);
        return { card, startMs: start.getTime(), endMs: Math.max(start.getTime() + 86400000, end.getTime()) };
      })
      .sort((a, b) => a.startMs - b.startMs);
  }, [filteredCards]);

  const { minMs, totalSpanMs } = useMemo(() => {
    if (scheduledCards.length === 0) {
      return { minMs: 0, totalSpanMs: 1 };
    }
    const min = Math.min(...scheduledCards.map((s) => s.startMs));
    const max = Math.max(...scheduledCards.map((s) => s.endMs));
    return {
      minMs: min,
      totalSpanMs: Math.max(86400000, max - min),
    };
  }, [scheduledCards]);

  if (scheduledCards.length === 0) {
    return (
      <div className="mx-auto max-w-4xl rounded-xl border border-zinc-200/80 bg-white p-10 text-center dark:border-zinc-800/80 dark:bg-zinc-900">
        <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-zinc-200 dark:border-zinc-800">
          <CalendarClock className="h-5 w-5 text-indigo-500" />
        </div>
        <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
          No scheduled cards on timeline
        </h3>
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
          Add a Start Date or Due Date to any card to visualize it on the Gantt timeline.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1640px] rounded-xl border border-zinc-200/80 bg-white shadow-2xs dark:border-zinc-800/80 dark:bg-zinc-900/90 overflow-hidden">
      <div className="flex items-center justify-between border-b border-zinc-200/80 px-4 py-3 dark:border-zinc-800/80">
        <div className="flex items-center gap-2">
          <CalendarClock className="h-4 w-4 text-indigo-500" />
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            Timeline &amp; Gantt Schedule
          </h2>
          <span className="rounded-full bg-zinc-100 px-2 py-0.5 font-mono tabular-nums text-[11px] text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
            {scheduledCards.length} scheduled
          </span>
        </div>
        <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
          {new Date(minMs).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}
          {" — "}
          {new Date(minMs + totalSpanMs).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}
        </span>
      </div>

      <div className="overflow-x-auto">
        <div className="min-w-[680px]">
          <div className="grid grid-cols-12 items-center gap-3 border-b border-zinc-200/70 bg-zinc-50/70 px-4 py-2 text-[10px] font-mono tabular-nums text-zinc-500 dark:border-zinc-800/70 dark:bg-zinc-950/40 dark:text-zinc-400">
            <div className="col-span-5 sm:col-span-4 font-sans text-[10px] font-semibold uppercase tracking-wider">
              Task
            </div>
            <div className="col-span-7 sm:col-span-8 flex items-center justify-between">
              {[0, 0.25, 0.5, 0.75, 1].map((pct) => (
                <span key={pct}>
                  {new Date(minMs + totalSpanMs * pct).toLocaleDateString(
                    "en-US",
                    { month: "short", day: "numeric", timeZone: "UTC" }
                  )}
                </span>
              ))}
            </div>
          </div>

          <div className="divide-y divide-zinc-200/60 dark:divide-zinc-800/60">
        {scheduledCards.map(({ card, startMs, endMs }) => {
          const leftPct = Math.max(0, Math.min(92, ((startMs - minMs) / totalSpanMs) * 100));
          const widthPct = Math.max(6, Math.min(100 - leftPct, ((endMs - startMs) / totalSpanMs) * 100));
          const colTitle = board.columns.find((c) => c.id === card.column_id)?.title ?? "";
          const barColor = card.is_due_complete
            ? "bg-emerald-500/85 text-white"
            : card.priority === "URGENT"
            ? "bg-rose-500/85 text-white"
            : card.priority === "HIGH"
            ? "bg-amber-500/85 text-white"
            : "bg-indigo-500/85 text-white";

          return (
            <div
              key={card.id}
              className="grid grid-cols-12 items-center gap-3 px-4 py-2.5 hover:bg-zinc-50/80 dark:hover:bg-zinc-800/40"
            >
              <button
                type="button"
                onClick={() => setSelectedCardId(card.id)}
                className="col-span-5 sm:col-span-4 text-left min-w-0"
              >
                <div className="flex items-center gap-1.5">
                  {card.is_due_complete ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                  ) : (
                    <Flag className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                  )}
                  <span className="truncate text-xs font-medium text-zinc-900 dark:text-zinc-100 hover:underline">
                    {card.title}
                  </span>
                </div>
                <div className="mt-0.5 flex items-center gap-2 text-[10px] text-zinc-500 dark:text-zinc-400">
                  <span>{colTitle}</span>
                  <span className="font-mono tabular-nums">
                    <Clock className="inline h-2.5 w-2.5 mr-0.5" />
                    {new Date(endMs).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                      timeZone: "UTC",
                    })}
                  </span>
                </div>
              </button>

              <div className="col-span-7 sm:col-span-8 relative h-7 rounded-md bg-zinc-100/80 dark:bg-zinc-950/60 border border-zinc-200/60 dark:border-zinc-800/60">
                <button
                  type="button"
                  onClick={() => setSelectedCardId(card.id)}
                  style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                  className={`absolute top-1 bottom-1 rounded px-2 text-[10px] font-medium truncate shadow-2xs transition-opacity hover:opacity-90 ${barColor}`}
                >
                  {card.title}
                </button>
              </div>
            </div>
          );
        })}
          </div>
        </div>
      </div>
    </div>
  );
}
