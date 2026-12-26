"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertTriangle,
  Archive,
  BarChart3,
  Bell,
  Calendar,
  CalendarClock,
  Check,
  Download,
  Eye,
  Filter,
  Home,
  Kanban,
  Laptop,
  Layers,
  LogOut,
  Moon,
  Palette,
  PanelLeft,
  Plus,
  Radio,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Star,
  Sun,
  Table2,
  Timer,
  UserPlus,
  Users,
  Workflow,
  X,
  Zap,
} from "lucide-react";
import { Priority, UpdateBoardRequest } from "@kanbanify/contracts";
import {
  DEMO_USERS,
  DueFilter,
  ThemeMode,
  useWorkspaceStore,
} from "@/store/workspace-store";
import { LABEL_COLOR_MAP } from "@/lib/trello-theme";
import { apiClient } from "@/lib/api-client";
import type { Notification } from "@kanbanify/contracts";

interface WorkspaceHeaderProps {
  onToggleMockMode: (nextUseMock: boolean) => void;
  onResetMockData: () => void;
  onUpdateBoard: (payload: UpdateBoardRequest) => Promise<void>;
}

const PRIORITIES: Array<{ label: string; value: Priority | "ALL" }> = [
  { label: "All", value: "ALL" },
  { label: "Urgent", value: "URGENT" },
  { label: "High", value: "HIGH" },
  { label: "Medium", value: "MEDIUM" },
  { label: "Low", value: "LOW" },
];

const DUE_FILTERS: Array<{ label: string; value: DueFilter }> = [
  { label: "Any Date", value: "ALL" },
  { label: "Overdue", value: "OVERDUE" },
  { label: "Due Soon (48h)", value: "DUE_SOON" },
  { label: "Completed", value: "COMPLETED" },
  { label: "No Due Date", value: "NO_DATE" },
];

export function WorkspaceHeader({
  onToggleMockMode,
  onResetMockData,
  onUpdateBoard,
}: WorkspaceHeaderProps) {
  const board = useWorkspaceStore((s) => s.board);
  const viewMode = useWorkspaceStore((s) => s.viewMode);
  const setViewMode = useWorkspaceStore((s) => s.setViewMode);
  const themeMode = useWorkspaceStore((s) => s.themeMode);
  const setThemeMode = useWorkspaceStore((s) => s.setThemeMode);
  const useMockMode = useWorkspaceStore((s) => s.useMockMode);
  const wsStatus = useWorkspaceStore((s) => s.wsStatus);
  const fallbackNotice = useWorkspaceStore((s) => s.fallbackNotice);
  const setFallbackNotice = useWorkspaceStore((s) => s.setFallbackNotice);

  const priorityFilter = useWorkspaceStore((s) => s.priorityFilter);
  const setPriorityFilter = useWorkspaceStore((s) => s.setPriorityFilter);
  const searchQuery = useWorkspaceStore((s) => s.searchQuery);
  const setSearchQuery = useWorkspaceStore((s) => s.setSearchQuery);
  const onlyBlockedFilter = useWorkspaceStore((s) => s.onlyBlockedFilter);
  const setOnlyBlockedFilter = useWorkspaceStore((s) => s.setOnlyBlockedFilter);
  const memberFilterId = useWorkspaceStore((s) => s.memberFilterId);
  const setMemberFilterId = useWorkspaceStore((s) => s.setMemberFilterId);
  const labelFilterIds = useWorkspaceStore((s) => s.labelFilterIds);
  const toggleLabelFilterId = useWorkspaceStore((s) => s.toggleLabelFilterId);
  const dueFilter = useWorkspaceStore((s) => s.dueFilter);
  const setDueFilter = useWorkspaceStore((s) => s.setDueFilter);
  const clearAllFilters = useWorkspaceStore((s) => s.clearAllFilters);

  const setCommandPaletteOpen = useWorkspaceStore(
    (s) => s.setCommandPaletteOpen
  );
  const openCreateCardModal = useWorkspaceStore((s) => s.openCreateCardModal);
  const setArchivedDrawerOpen = useWorkspaceStore(
    (s) => s.setArchivedDrawerOpen
  );
  const setBoardMenuOpen = useWorkspaceStore((s) => s.setBoardMenuOpen);
  const isSidebarOpen = useWorkspaceStore((s) => s.isSidebarOpen);
  const toggleSidebar = useWorkspaceStore((s) => s.toggleSidebar);
  const setAutomationModalOpen = useWorkspaceStore(
    (s) => s.setAutomationModalOpen
  );
  const setImportExportModalOpen = useWorkspaceStore(
    (s) => s.setImportExportModalOpen
  );
  const setCustomFieldsModalOpen = useWorkspaceStore(
    (s) => s.setCustomFieldsModalOpen
  );
  const setThemeStudioOpen = useWorkspaceStore(
    (s) => s.setThemeStudioOpen
  );
  const setPomodoroOpen = useWorkspaceStore((s) => s.setPomodoroOpen);
  const automationRules = useWorkspaceStore((s) => s.automationRules);
  const activeRulesCount = automationRules.filter((r) => r.is_enabled).length;

  const presences = useWorkspaceStore((s) => s.presences);
  const isSimulatingCollaborator = useWorkspaceStore(
    (s) => s.isSimulatingCollaborator
  );
  const setSimulatingCollaborator = useWorkspaceStore(
    (s) => s.setSimulatingCollaborator
  );
  const setWebhooksModalOpen = useWorkspaceStore(
    (s) => s.setWebhooksModalOpen
  );
  const enabledWebhooksCount = (board.webhooks ?? []).filter(
    (w) => w.is_enabled
  ).length;

  const currentUser = useWorkspaceStore((s) => s.currentUser);
  const activeRole = useWorkspaceStore((s) => s.activeRole);
  const switchDemoUser = useWorkspaceStore((s) => s.switchDemoUser);
  const setShareModalOpen = useWorkspaceStore((s) => s.setShareModalOpen);
  const setSelectedCardId = useWorkspaceStore((s) => s.setSelectedCardId);
  const setActiveBoardId = useWorkspaceStore((s) => s.setActiveBoardId);
  const logout = useWorkspaceStore((s) => s.logout);
  const router = useRouter();

  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  const [isToolsMenuOpen, setIsToolsMenuOpen] = useState(false);
  const toolsMenuRef = useRef<HTMLDivElement>(null);

  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (useMockMode) return;
    let cancelled = false;
    const fetchNotifs = () => {
      apiClient
        .listNotifications()
        .then((items) => {
          if (!cancelled) setNotifications(items);
        })
        .catch(() => undefined);
    };
    fetchNotifs();
    const timer = window.setInterval(fetchNotifs, 5000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [useMockMode, board.id, currentUser.id]);

  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(board.title);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const filterPopoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setTitleDraft(board.title);
  }, [board.title]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        filterPopoverRef.current &&
        !filterPopoverRef.current.contains(e.target as Node)
      ) {
        setIsFilterOpen(false);
      }
      if (
        userMenuRef.current &&
        !userMenuRef.current.contains(e.target as Node)
      ) {
        setIsUserMenuOpen(false);
      }
      if (
        toolsMenuRef.current &&
        !toolsMenuRef.current.contains(e.target as Node)
      ) {
        setIsToolsMenuOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setIsNotifOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsFilterOpen(false);
        setIsUserMenuOpen(false);
        setIsToolsMenuOpen(false);
        setIsNotifOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  const handleSaveBoardTitle = async () => {
    setIsEditingTitle(false);
    const trimmed = titleDraft.trim();
    if (!trimmed || trimmed === board.title) {
      setTitleDraft(board.title);
      return;
    }
    await onUpdateBoard({ title: trimmed });
  };

  const activeCards = board.cards.filter((c) => !c.is_archived);
  const archivedCount =
    board.cards.filter((c) => c.is_archived).length +
    board.columns.filter((col) => col.is_archived).length;
  const blockedCount = activeCards.filter(
    (c) => c.blocked_by_card_ids.length > 0
  ).length;
  const totalPoints = activeCards.reduce(
    (acc, c) => acc + (c.story_points ?? 0),
    0
  );

  const activeFilterCount =
    (priorityFilter !== "ALL" ? 1 : 0) +
    (onlyBlockedFilter ? 1 : 0) +
    (memberFilterId ? 1 : 0) +
    labelFilterIds.length +
    (dueFilter !== "ALL" ? 1 : 0);

  const themeOptions: Array<{
    mode: ThemeMode;
    label: string;
    icon: React.ReactNode;
  }> = [
    { mode: "light", label: "Light", icon: <Sun className="h-3.5 w-3.5" /> },
    { mode: "dark", label: "Dark", icon: <Moon className="h-3.5 w-3.5" /> },
    {
      mode: "system",
      label: "System",
      icon: <Laptop className="h-3.5 w-3.5" />,
    },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-200/80 bg-white/90 backdrop-blur-md transition-colors duration-150 dark:border-zinc-800/80 dark:bg-zinc-950/90">
      {/* Top Primary Bar */}
      <div className="mx-auto flex max-w-[1640px] items-center justify-between gap-2 px-3 py-2 sm:px-6">
        {/* Left: Brand, Sidebar Toggle, Board Title & Star */}
        <div className="flex min-w-0 items-center gap-2">
          <Link
            href="/boards"
            aria-label="All Boards"
            title="All Boards"
            className="flex shrink-0 items-center gap-1.5 rounded-lg border border-zinc-200/80 bg-white px-2 py-1.5 text-xs font-medium text-zinc-700 shadow-2xs transition-colors hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-zinc-700"
          >
            <Home className="h-3.5 w-3.5 text-indigo-500" />
            <span className="hidden sm:inline">Boards</span>
          </Link>

          <button
            type="button"
            onClick={toggleSidebar}
            aria-label={isSidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
            title={isSidebarOpen ? "Collapse sidebar ([)" : "Expand sidebar ([)"}
            className="flex shrink-0 items-center gap-1 rounded-lg border border-zinc-200/80 bg-zinc-50 px-2 py-1.5 text-xs text-zinc-600 transition-colors hover:border-zinc-300 hover:bg-white dark:border-zinc-800/80 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-zinc-700"
          >
            <PanelLeft className="h-3.5 w-3.5" />
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-1">
              {isEditingTitle ? (
                <input
                  type="text"
                  autoFocus
                  value={titleDraft}
                  onChange={(e) => setTitleDraft(e.target.value)}
                  onBlur={handleSaveBoardTitle}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleSaveBoardTitle();
                    if (e.key === "Escape") {
                      setTitleDraft(board.title);
                      setIsEditingTitle(false);
                    }
                  }}
                  className="w-40 sm:w-56 rounded-md border border-indigo-500 bg-white px-2 py-0.5 text-sm font-semibold tracking-tight text-zinc-900 focus:outline-none dark:bg-zinc-900 dark:text-zinc-100"
                />
              ) : (
                <button
                  type="button"
                  onClick={() => setIsEditingTitle(true)}
                  title="Click to rename board"
                  className="-mx-1 max-w-[130px] sm:max-w-[260px] truncate rounded-md px-1.5 py-0.5 text-left text-sm font-semibold tracking-tight text-zinc-900 transition-colors hover:bg-zinc-100 dark:text-zinc-100 dark:hover:bg-zinc-800/80"
                >
                  {board.title}
                </button>
              )}

              <button
                type="button"
                onClick={() =>
                  onUpdateBoard({ is_starred: !board.is_starred })
                }
                aria-label={board.is_starred ? "Unstar board" : "Star board"}
                title={board.is_starred ? "Unstar board" : "Star board"}
                className={`shrink-0 rounded-md p-1 transition-colors ${
                  board.is_starred
                    ? "text-amber-500 hover:bg-amber-500/10"
                    : "text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                }`}
              >
                <Star
                  className={`h-3.5 w-3.5 ${
                    board.is_starred ? "fill-amber-400 text-amber-500" : ""
                  }`}
                />
              </button>

              <span className="hidden lg:inline-flex items-center font-mono tabular-nums text-[11px] text-zinc-500 dark:text-zinc-400 ml-1">
                {activeCards.length} cards · {totalPoints} pts
              </span>

              {activeRole === "VIEWER" && (
                <span
                  title="You have read-only Viewer permissions on this board"
                  className="hidden xl:inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300 ml-1"
                >
                  <Eye className="h-3 w-3" />
                  <span>View-Only</span>
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Right: Presence, Cmd+K, Tools Menu, Share, User Menu, New Card */}
        <div className="flex shrink-0 items-center gap-1.5">
          {presences.length > 0 && (
            <div className="hidden lg:flex items-center -space-x-1.5 mr-1">
              {presences.slice(0, 4).map((p) => {
                const isEditing = p.status === "EDITING";
                return (
                  <div
                    key={p.user_id}
                    title={`${p.user_name} (${p.status.toLowerCase()})`}
                    className={`flex h-6 w-6 items-center justify-center rounded-full border-2 border-white dark:border-zinc-950 text-[10px] font-bold text-white ${
                      isEditing ? "ring-2 ring-emerald-500" : ""
                    }`}
                    style={{ backgroundColor: p.color }}
                  >
                    {p.initials}
                  </div>
                );
              })}
            </div>
          )}

          {/* Command Palette Button (Cmd+K) */}
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(true)}
            aria-label="Open command palette"
            title="Command Palette (Ctrl+K)"
            className="flex items-center gap-1.5 rounded-lg border border-zinc-200/80 bg-zinc-50 px-2 py-1.5 text-xs text-zinc-600 transition-colors hover:border-zinc-300 hover:bg-white dark:border-zinc-800/80 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-zinc-700"
          >
            <Search className="h-3.5 w-3.5 text-zinc-400" />
            <kbd className="hidden sm:inline font-mono text-[10px] font-medium text-zinc-500 dark:text-zinc-400">
              ⌘K
            </kbd>
          </button>

          {/* Tools & Power-Ups Popover */}
          <div className="relative" ref={toolsMenuRef}>
            <button
              type="button"
              onClick={() => setIsToolsMenuOpen(!isToolsMenuOpen)}
              aria-label="Board tools and settings"
              aria-expanded={isToolsMenuOpen}
              title="Board tools, automations, theme, webhooks & settings"
              className="flex items-center gap-1.5 rounded-lg border border-zinc-200/80 bg-zinc-50 px-2.5 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:border-zinc-300 hover:bg-white dark:border-zinc-800/80 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-zinc-700"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-zinc-500" />
              <span className="hidden md:inline">Tools</span>
              {activeRulesCount + enabledWebhooksCount > 0 && (
                <span className="rounded-full bg-indigo-500/15 px-1.5 font-mono tabular-nums text-[10px] font-semibold text-indigo-600 dark:text-indigo-300">
                  {activeRulesCount + enabledWebhooksCount}
                </span>
              )}
            </button>

            {isToolsMenuOpen && (
              <div className="absolute right-0 z-50 mt-2 w-72 rounded-xl border border-zinc-200/90 bg-white p-2 shadow-lg dark:border-zinc-800 dark:bg-zinc-900">
                <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Board Power-Ups
                </div>
                <div className="space-y-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setIsToolsMenuOpen(false);
                      setAutomationModalOpen(true);
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
                  >
                    <span className="flex items-center gap-2">
                      <Zap className="h-3.5 w-3.5 text-amber-500" />
                      Automation Rules
                    </span>
                    <span className="font-mono tabular-nums text-[11px] text-zinc-400">
                      {activeRulesCount}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsToolsMenuOpen(false);
                      setWebhooksModalOpen(true);
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
                  >
                    <span className="flex items-center gap-2">
                      <Bell className="h-3.5 w-3.5 text-indigo-500" />
                      Webhooks
                    </span>
                    <span className="font-mono tabular-nums text-[11px] text-zinc-400">
                      {enabledWebhooksCount}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsToolsMenuOpen(false);
                      setCustomFieldsModalOpen(true);
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
                  >
                    <span className="flex items-center gap-2">
                      <Layers className="h-3.5 w-3.5 text-indigo-500" />
                      Custom Fields
                    </span>
                    <span className="font-mono tabular-nums text-[11px] text-zinc-400">
                      {board.custom_fields?.length ?? 0}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsToolsMenuOpen(false);
                      setPomodoroOpen(true);
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
                  >
                    <span className="flex items-center gap-2">
                      <Timer className="h-3.5 w-3.5 text-rose-500" />
                      Pomodoro Focus
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsToolsMenuOpen(false);
                      setImportExportModalOpen(true);
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
                  >
                    <span className="flex items-center gap-2">
                      <Download className="h-3.5 w-3.5 text-zinc-500" />
                      Import / Export
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsToolsMenuOpen(false);
                      setArchivedDrawerOpen(true);
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
                  >
                    <span className="flex items-center gap-2">
                      <Archive className="h-3.5 w-3.5 text-amber-500" />
                      Archived Items
                    </span>
                    <span className="font-mono tabular-nums text-[11px] text-zinc-400">
                      {archivedCount}
                    </span>
                  </button>
                </div>

                <div className="my-1.5 border-t border-zinc-100 dark:border-zinc-800" />
                <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Appearance & Sync
                </div>
                <div className="space-y-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setIsToolsMenuOpen(false);
                      setThemeStudioOpen(true);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
                    Theme Studio
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsToolsMenuOpen(false);
                      setBoardMenuOpen(true);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
                  >
                    <Palette className="h-3.5 w-3.5 text-zinc-500" />
                    Board Menu & Labels
                  </button>
                </div>

                <div className="mt-2 flex items-center gap-1 rounded-lg border border-zinc-200/80 bg-zinc-50 p-0.5 dark:border-zinc-800 dark:bg-zinc-950">
                  {themeOptions.map((opt) => {
                    const active = themeMode === opt.mode;
                    return (
                      <button
                        key={opt.mode}
                        type="button"
                        onClick={() => setThemeMode(opt.mode)}
                        className={`flex flex-1 items-center justify-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                          active
                            ? "bg-white text-zinc-900 shadow-2xs dark:bg-zinc-800 dark:text-zinc-100"
                            : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400"
                        }`}
                      >
                        {opt.icon}
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-2 flex items-center gap-1 rounded-lg border border-zinc-200/80 bg-zinc-50 p-0.5 dark:border-zinc-800 dark:bg-zinc-950">
                  <button
                    type="button"
                    onClick={() => onToggleMockMode(true)}
                    className={`flex flex-1 items-center justify-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium ${
                      useMockMode
                        ? "bg-white text-zinc-900 shadow-2xs dark:bg-zinc-800 dark:text-zinc-100"
                        : "text-zinc-500"
                    }`}
                  >
                    Mock
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleMockMode(false)}
                    className={`flex flex-1 items-center justify-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium ${
                      !useMockMode
                        ? "bg-white text-zinc-900 shadow-2xs dark:bg-zinc-800 dark:text-zinc-100"
                        : "text-zinc-500"
                    }`}
                  >
                    <Radio
                      className={`h-3 w-3 ${
                        !useMockMode && wsStatus === "connected"
                          ? "text-emerald-500"
                          : "text-indigo-500"
                      }`}
                    />
                    Live API
                  </button>
                  {useMockMode && (
                    <button
                      type="button"
                      onClick={onResetMockData}
                      aria-label="Reset mock data"
                      title="Reset Mock Data"
                      className="rounded p-1 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                    >
                      <RotateCcw className="h-3 w-3" />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setSimulatingCollaborator(!isSimulatingCollaborator)
                  }
                  className={`mt-1.5 flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    isSimulatingCollaborator
                      ? "bg-indigo-500/10 text-indigo-600 dark:text-indigo-300"
                      : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Users className="h-3.5 w-3.5" />
                    Simulate Live Collaborator
                  </span>
                  <span className="text-[10px] font-mono">
                    {isSimulatingCollaborator ? "ON" : "OFF"}
                  </span>
                </button>

                {currentUser.default_role === "ADMIN" && activeRole === "ADMIN" && (
                  <Link
                    href="/admin"
                    onClick={() => setIsToolsMenuOpen(false)}
                    className="mt-1.5 flex w-full items-center gap-2 rounded-lg border border-indigo-500/20 bg-indigo-500/5 px-2.5 py-1.5 text-xs font-medium text-indigo-600 hover:bg-indigo-500/15 dark:text-indigo-400"
                  >
                    <Users className="h-3.5 w-3.5" />
                    Admin User Management
                  </Link>
                )}
              </div>
            )}
          </div>

          {/* Notification Center */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => {
                const next = !isNotifOpen;
                setIsNotifOpen(next);
                if (next && !useMockMode) {
                  apiClient
                    .listNotifications()
                    .then((items) => setNotifications(items))
                    .catch(() => undefined);
                }
              }}
              aria-label="Notifications"
              title="Notifications"
              className="relative flex items-center justify-center rounded-lg border border-zinc-200/80 bg-zinc-50 p-1.5 text-zinc-600 transition-colors hover:border-zinc-300 hover:bg-white dark:border-zinc-800/80 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-zinc-700"
            >
              <Bell className="h-3.5 w-3.5" />
              {notifications.some((n) => !n.is_read) && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 font-mono text-[9px] font-bold text-white">
                  {notifications.filter((n) => !n.is_read).length}
                </span>
              )}
            </button>

            {isNotifOpen && (
              <div className="absolute right-0 z-50 mt-2 w-80 rounded-xl border border-zinc-200/90 bg-white p-3 shadow-lg dark:border-zinc-800 dark:bg-zinc-900">
                <div className="mb-2 flex items-center justify-between border-b border-zinc-100 pb-2 dark:border-zinc-800">
                  <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    Notifications
                  </span>
                  {notifications.some((n) => !n.is_read) && (
                    <button
                      type="button"
                      onClick={() => {
                        setNotifications((prev) =>
                          prev.map((n) => ({ ...n, is_read: true }))
                        );
                        if (!useMockMode) {
                          void apiClient.markAllNotificationsRead().catch(() => undefined);
                        }
                      }}
                      className="text-[11px] font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                    >
                      Mark all read
                    </button>
                  )}
                </div>
                {notifications.length === 0 ? (
                  <p className="py-4 text-center text-xs text-zinc-500 dark:text-zinc-400">
                    You&apos;re all caught up. Mentions and due reminders appear here.
                  </p>
                ) : (
                  <div className="max-h-72 space-y-1.5 overflow-y-auto">
                    {notifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          setNotifications((prev) =>
                            prev.map((item) =>
                              item.id === n.id ? { ...item, is_read: true } : item
                            )
                          );
                          if (!useMockMode) {
                            void apiClient.markNotificationRead(n.id).catch(() => undefined);
                          }
                          setIsNotifOpen(false);
                          if (n.board_id && n.board_id !== board.id) {
                            setActiveBoardId(n.board_id);
                            router.replace(`/?boardId=${encodeURIComponent(n.board_id)}`, {
                              scroll: false,
                            });
                          }
                          if (n.card_id) {
                            setSelectedCardId(n.card_id);
                          }
                        }}
                        className={`w-full rounded-lg border p-2 text-left text-xs transition-colors ${
                          n.is_read
                            ? "border-zinc-200/60 bg-zinc-50/50 text-zinc-500 dark:border-zinc-800/60 dark:bg-zinc-950/40 dark:text-zinc-400"
                            : "border-indigo-500/30 bg-indigo-500/5 text-zinc-900 dark:text-zinc-100"
                        }`}
                      >
                        <div className="font-semibold">{n.title}</div>
                        <div className="mt-0.5 text-[11px] opacity-80 line-clamp-2">
                          {n.message}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Share Button */}
          <button
            type="button"
            onClick={() => setShareModalOpen(true)}
            aria-label="Share board"
            title="Share Board & Manage Members"
            className="flex items-center gap-1.5 rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 transition-colors hover:bg-indigo-500/20 dark:border-indigo-400/30 dark:bg-indigo-400/10 dark:text-indigo-300"
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Share</span>
          </button>

          {/* User Profile & Role Switcher */}
          <div className="relative" ref={userMenuRef}>
            <button
              type="button"
              onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
              aria-label="Account and role menu"
              aria-expanded={isUserMenuOpen}
              className="flex items-center gap-1.5 rounded-lg border border-zinc-200/80 bg-white p-1 pr-2 text-xs font-medium text-zinc-700 shadow-2xs transition-colors hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-zinc-700"
            >
              <div
                className="flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold text-white"
                style={{ backgroundColor: currentUser.color || "#6366f1" }}
              >
                {currentUser.initials}
              </div>
              <span className="hidden md:inline font-medium text-zinc-900 dark:text-zinc-100">
                {currentUser.name}
              </span>
              <span
                className={`hidden sm:inline rounded-full px-1.5 py-0.2 text-[10px] font-semibold border ${
                  activeRole === "ADMIN"
                    ? "border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-300"
                    : activeRole === "EDITOR"
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                      : "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                }`}
              >
                {activeRole === "ADMIN"
                  ? "Admin"
                  : activeRole === "EDITOR"
                    ? "Editor"
                    : "Viewer"}
              </span>
            </button>

            {isUserMenuOpen && (
              <div className="absolute right-0 z-50 mt-2 w-72 rounded-xl border border-zinc-200/90 bg-white p-3 shadow-lg dark:border-zinc-800 dark:bg-zinc-900">
                <div className="flex items-center gap-2.5 border-b border-zinc-100 pb-2.5 mb-2.5 dark:border-zinc-800">
                  <div
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                    style={{ backgroundColor: currentUser.color || "#6366f1" }}
                  >
                    {currentUser.initials}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                      {currentUser.name}
                    </div>
                    <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                      {currentUser.email}
                    </div>
                  </div>
                </div>

                <div className="mb-2">
                  <div className="text-[10px] font-semibold text-zinc-400 uppercase tracking-wider mb-1.5">
                    Demo Persona Switcher
                  </div>
                  <div className="space-y-1">
                    {DEMO_USERS.map((demo) => {
                      const isSelected = currentUser.email === demo.email;
                      return (
                        <button
                          key={demo.id}
                          type="button"
                          onClick={async () => {
                            setIsUserMenuOpen(false);
                            if (!useMockMode) {
                              try {
                                const res = await apiClient.login(
                                  { email: demo.email, password: "" },
                                  { useMock: false }
                                );
                                switchDemoUser(res.user, res.token);
                                return;
                              } catch {
                                // fallback below
                              }
                            }
                            switchDemoUser(demo);
                          }}
                          className={`w-full flex items-center justify-between rounded-lg px-2 py-1.5 text-xs transition-colors ${
                            isSelected
                              ? "bg-indigo-50 font-semibold text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300"
                              : "text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                          }`}
                        >
                          <span className="truncate">{demo.name}</span>
                          <span className="text-[10px] font-mono text-zinc-400">
                            {demo.default_role}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="border-t border-zinc-100 pt-2 dark:border-zinc-800">
                  <button
                    type="button"
                    onClick={() => {
                      setIsUserMenuOpen(false);
                      logout();
                      router.replace("/login");
                    }}
                    className="w-full flex items-center justify-center gap-2 rounded-lg bg-red-500/10 border border-red-500/20 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-500/20 dark:text-red-400"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Log Out</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Primary CTA: New Card */}
          <button
            type="button"
            disabled={activeRole === "VIEWER"}
            onClick={() => openCreateCardModal(null)}
            aria-label="New Card"
            title={
              activeRole === "VIEWER"
                ? "Viewer role has read-only permissions"
                : "Create a new card"
            }
            className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium shadow-2xs transition-all duration-100 active:scale-[0.98] ${
              activeRole === "VIEWER"
                ? "bg-zinc-200 text-zinc-400 cursor-not-allowed dark:bg-zinc-800 dark:text-zinc-500"
                : "bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
            }`}
          >
            <Plus className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">New Card</span>
          </button>
        </div>
      </div>

      {/* Sub-navigation Bar: Scrollable View Switcher, Filters & Search */}
      <div className="mx-auto flex max-w-[1640px] items-center justify-between gap-2 border-t border-zinc-200/60 px-3 py-1.5 sm:px-6 dark:border-zinc-800/60">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <div className="flex items-center overflow-x-auto max-w-full rounded-lg border border-zinc-200/80 bg-zinc-50 p-0.5 dark:border-zinc-800/80 dark:bg-zinc-900/90">
            <button
              type="button"
              onClick={() => setViewMode("kanban")}
              className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                viewMode === "kanban"
                  ? "bg-white text-zinc-900 shadow-2xs dark:bg-zinc-800 dark:text-zinc-100"
                  : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
              }`}
            >
              <Kanban className="h-3.5 w-3.5" />
              <span>Board</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                viewMode === "table"
                  ? "bg-white text-zinc-900 shadow-2xs dark:bg-zinc-800 dark:text-zinc-100"
                  : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
              }`}
            >
              <Table2 className="h-3.5 w-3.5" />
              <span>Table</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("calendar")}
              className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                viewMode === "calendar"
                  ? "bg-white text-zinc-900 shadow-2xs dark:bg-zinc-800 dark:text-zinc-100"
                  : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
              }`}
            >
              <Calendar className="h-3.5 w-3.5" />
              <span>Calendar</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("timeline")}
              className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                viewMode === "timeline"
                  ? "bg-white text-zinc-900 shadow-2xs dark:bg-zinc-800 dark:text-zinc-100"
                  : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
              }`}
            >
              <CalendarClock className="h-3.5 w-3.5" />
              <span>Timeline</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("analytics")}
              className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                viewMode === "analytics"
                  ? "bg-white text-indigo-600 shadow-2xs dark:bg-zinc-800 dark:text-indigo-300"
                  : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              <span>Analytics</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("graph")}
              className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                viewMode === "graph"
                  ? "bg-white text-rose-600 shadow-2xs dark:bg-zinc-800 dark:text-rose-300"
                  : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
              }`}
            >
              <Workflow className="h-3.5 w-3.5" />
              <span>Graph</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("retro")}
              className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                viewMode === "retro"
                  ? "bg-white text-emerald-600 shadow-2xs dark:bg-zinc-800 dark:text-emerald-300"
                  : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
              }`}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Retro</span>
            </button>
          </div>

          <div className="hidden lg:flex items-center gap-1.5">
            <div className="flex -space-x-1.5">
              {board.members.map((member) => {
                const isSelected = memberFilterId === member.id;
                return (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() =>
                      setMemberFilterId(isSelected ? null : member.id)
                    }
                    title={`Filter by ${member.name}`}
                    className={`relative inline-flex h-6 w-6 items-center justify-center rounded-full border-2 text-[10px] font-bold text-white transition-transform hover:z-10 hover:scale-110 ${
                      isSelected
                        ? "z-10 scale-110 border-indigo-500 ring-2 ring-indigo-500/40"
                        : "border-white dark:border-zinc-950"
                    }`}
                    style={{ backgroundColor: member.color }}
                  >
                    {member.initials}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setOnlyBlockedFilter(!onlyBlockedFilter)}
            aria-label="Filter blocked cards"
            className={`hidden md:flex shrink-0 items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
              onlyBlockedFilter
                ? "border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-300"
                : "border-zinc-200/80 bg-zinc-50 text-zinc-600 hover:border-zinc-300 dark:border-zinc-800/80 dark:bg-zinc-900 dark:text-zinc-400"
            }`}
          >
            <AlertTriangle className="h-3 w-3 text-red-500" />
            <span>Blockers</span>
            <span className="font-mono tabular-nums text-[10px] font-semibold text-red-600 dark:text-red-400">
              {blockedCount}
            </span>
          </button>
        </div>

        {/* Right: Filter Popover + Compact Search */}
        <div className="flex shrink-0 items-center gap-1.5">
          <div className="relative" ref={filterPopoverRef}>
            <button
              type="button"
              onClick={() => setIsFilterOpen(!isFilterOpen)}
              aria-label="Filter board cards"
              className={`flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs font-medium transition-colors ${
                activeFilterCount > 0 || isFilterOpen
                  ? "border-indigo-500/50 bg-indigo-500/10 text-indigo-600 dark:text-indigo-300"
                  : "border-zinc-200/80 bg-zinc-50 text-zinc-600 hover:border-zinc-300 dark:border-zinc-800/80 dark:bg-zinc-900 dark:text-zinc-300"
              }`}
            >
              <Filter className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Filter</span>
              {activeFilterCount > 0 && (
                <span className="rounded-full bg-indigo-600 px-1.5 font-mono tabular-nums text-[10px] font-bold text-white">
                  {activeFilterCount}
                </span>
              )}
            </button>

            {isFilterOpen && (
              <div className="absolute right-0 z-50 mt-2 w-72 sm:w-80 rounded-xl border border-zinc-200/90 bg-white p-4 shadow-lg dark:border-zinc-800 dark:bg-zinc-900">
                <div className="mb-3 flex items-center justify-between border-b border-zinc-100 pb-2 dark:border-zinc-800">
                  <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    Filter Board Cards
                  </span>
                  {activeFilterCount > 0 && (
                    <button
                      type="button"
                      onClick={clearAllFilters}
                      className="text-[11px] font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                    >
                      Clear all ({activeFilterCount})
                    </button>
                  )}
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="mb-1.5 block text-[10px] font-semibold tracking-wider text-zinc-400 uppercase">
                      Color Labels
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {board.labels.map((lbl) => {
                        const style = LABEL_COLOR_MAP[lbl.color];
                        const active = labelFilterIds.includes(lbl.id);
                        return (
                          <button
                            key={lbl.id}
                            type="button"
                            onClick={() => toggleLabelFilterId(lbl.id)}
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-medium transition-all ${
                              active
                                ? "ring-2 ring-indigo-500 " +
                                  style.pillBg +
                                  " " +
                                  style.pillText
                                : style.pillBg +
                                  " " +
                                  style.pillText +
                                  " opacity-80 hover:opacity-100"
                            }`}
                          >
                            <span
                              className={`h-2 w-2 rounded-full ${style.dot}`}
                            />
                            <span>{lbl.name || style.name}</span>
                            {active && <Check className="h-3 w-3" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-[10px] font-semibold tracking-wider text-zinc-400 uppercase">
                      Priority
                    </label>
                    <div className="flex flex-wrap gap-1">
                      {PRIORITIES.map((p) => {
                        const active = priorityFilter === p.value;
                        return (
                          <button
                            key={p.value}
                            type="button"
                            onClick={() => setPriorityFilter(p.value)}
                            className={`rounded-lg px-2 py-1 text-[11px] font-medium transition-colors ${
                              active
                                ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950"
                                : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300"
                            }`}
                          >
                            {p.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-[10px] font-semibold tracking-wider text-zinc-400 uppercase">
                      Due Date Status
                    </label>
                    <div className="flex flex-wrap gap-1">
                      {DUE_FILTERS.map((df) => {
                        const active = dueFilter === df.value;
                        return (
                          <button
                            key={df.value}
                            type="button"
                            onClick={() => setDueFilter(df.value)}
                            className={`rounded-lg px-2 py-1 text-[11px] font-medium transition-colors ${
                              active
                                ? "bg-indigo-600 text-white"
                                : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300"
                            }`}
                          >
                            {df.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="relative hidden sm:block w-44 md:w-56">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search cards..."
              className="w-full rounded-lg border border-zinc-200/80 bg-zinc-50 py-1 pr-7 pl-8 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-zinc-800/80 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-indigo-400 dark:focus:bg-zinc-900 dark:focus:text-zinc-100"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery("")}
                className="absolute top-1/2 right-2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Automatic Fallback Notice Banner (if Live API was unreachable) */}
      {fallbackNotice && (
        <div className="flex items-center justify-between border-t border-amber-500/20 bg-amber-500/10 px-4 py-1.5 text-xs text-amber-800 sm:px-6 dark:text-amber-300">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-amber-500" />
            <span>
              <strong>Graceful Mock Fallback Active:</strong> {fallbackNotice}.
              All changes are persisted locally in Mock Mode.
            </span>
          </div>
          <button
            type="button"
            aria-label="Dismiss fallback notice"
            onClick={() => setFallbackNotice(null)}
            className="rounded p-0.5 hover:bg-amber-500/20"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </header>
  );
}
