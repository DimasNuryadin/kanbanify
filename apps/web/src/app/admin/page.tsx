"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import type { AuthUser, BoardRole } from "@kanbanify/contracts";
import { AuthGuard } from "@/components/auth-guard";
import { apiClient, ApiHttpError } from "@/lib/api-client";
import { useWorkspaceStore } from "@/store/workspace-store";

function AdminUsersContent() {
  const currentUser = useWorkspaceStore((s) => s.currentUser);
  const activeRole = useWorkspaceStore((s) => s.activeRole);
  const isAdmin = currentUser.default_role === "ADMIN" && activeRole === "ADMIN";

  const [users, setUsers] = useState<AuthUser[]>([]);
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  // Create new user form state
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<BoardRole>("EDITOR");

  const loadUsers = useCallback(async () => {
    if (!isAdmin) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const list = await apiClient.listUsers();
      setUsers(list);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiHttpError
          ? err.message
          : "Unable to reach backend API to load users."
      );
    } finally {
      setIsLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.default_role.toLowerCase().includes(q)
    );
  }, [users, search]);

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-xl border border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900 p-6 text-center shadow-xs">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-500">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <h1 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            403 — Admin Access Required
          </h1>
          <p className="mt-1.5 text-xs text-zinc-600 dark:text-zinc-400">
            You are signed in as <span className="font-semibold">{currentUser.name}</span>{" "}
            (<span className="font-mono">{activeRole}</span>). Only Workspace Admins can
            access User Management.
          </p>
          <Link
            href="/boards"
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Return to Boards
          </Link>
        </div>
      </div>
    );
  }

  const handleRoleChange = async (user: AuthUser, nextRole: BoardRole) => {
    if (user.id === currentUser.id) return;
    setBusyUserId(user.id);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const updated = await apiClient.updateUserRole(user.id, nextRole);
      setUsers((prev) => prev.map((u) => (u.id === user.id ? updated : u)));
      setStatusMsg(`Updated ${user.name}'s role to ${nextRole}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to update role.");
    } finally {
      setBusyUserId(null);
    }
  };

  const handleDeleteUser = async (user: AuthUser) => {
    if (user.id === currentUser.id) return;
    setBusyUserId(user.id);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await apiClient.deleteUser(user.id);
      setUsers((prev) => prev.filter((u) => u.id !== user.id));
      setStatusMsg(`Deleted user ${user.name} (${user.email}).`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to delete user.");
    } finally {
      setBusyUserId(null);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const session = await apiClient.register(
        { name: newName.trim(), email: newEmail.trim(), password: newPassword },
        { useMock: false }
      );
      let createdUser = session.user;
      if (newRole !== "EDITOR") {
        createdUser = await apiClient.updateUserRole(session.user.id, newRole);
      }
      setUsers((prev) => [...prev, createdUser]);
      setNewName("");
      setNewEmail("");
      setNewPassword("");
      setNewRole("EDITOR");
      setIsCreateOpen(false);
      setStatusMsg(`Created user ${createdUser.name} (${createdUser.default_role}).`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to create user.");
    }
  };

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100">
      <header className="sticky top-0 z-30 border-b border-zinc-200/80 dark:border-zinc-800/80 bg-white/90 dark:bg-zinc-950/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/boards"
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200/80 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Boards
            </Link>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-indigo-500" />
              <h1 className="text-sm font-semibold tracking-tight">
                Admin User Management
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadUsers()}
              aria-label="Refresh users"
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200/80 bg-zinc-50 px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-white dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => setIsCreateOpen(!isCreateOpen)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>Add User</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 space-y-4">
        {errorMsg && (
          <div className="flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {statusMsg && (
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-700 dark:text-emerald-300">
            {statusMsg}
          </div>
        )}

        {isCreateOpen && (
          <form
            onSubmit={handleCreateUser}
            className="rounded-xl border border-zinc-200/80 bg-white p-4 shadow-2xs dark:border-zinc-800/80 dark:bg-zinc-900 space-y-3"
          >
            <div className="text-xs font-semibold">Create New Workspace User</div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <input
                type="text"
                required
                placeholder="Full Name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-950"
              />
              <input
                type="email"
                required
                placeholder="Email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                className="rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-950"
              />
              <input
                type="password"
                required
                minLength={8}
                placeholder="Password (min 8 chars)"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-950"
              />
              <select
                aria-label="New user role"
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as BoardRole)}
                className="rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-950"
              >
                <option value="EDITOR">EDITOR</option>
                <option value="VIEWER">VIEWER</option>
                <option value="ADMIN">ADMIN</option>
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsCreateOpen(false)}
                className="rounded-lg border border-zinc-200 px-3 py-1.5 text-xs text-zinc-600 dark:border-zinc-800 dark:text-zinc-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
              >
                Create User
              </button>
            </div>
          </form>
        )}

        <div className="rounded-xl border border-zinc-200/80 bg-white shadow-2xs dark:border-zinc-800/80 dark:bg-zinc-900 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200/80 px-4 py-3 dark:border-zinc-800/80">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-zinc-500" />
              <span className="text-xs font-semibold">
                Registered Users
              </span>
              <span className="rounded-full bg-zinc-100 px-2 py-0.5 font-mono tabular-nums text-[11px] text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                {filteredUsers.length}
              </span>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, email, role..."
                className="w-full rounded-lg border border-zinc-200/80 bg-zinc-50 py-1.5 pr-3 pl-8 text-xs focus:border-indigo-500 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-zinc-200/80 bg-zinc-50/70 text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:border-zinc-800/80 dark:bg-zinc-950/60 dark:text-zinc-400">
                <tr>
                  <th className="px-4 py-2.5">User</th>
                  <th className="px-4 py-2.5">Email</th>
                  <th className="px-4 py-2.5">Role</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200/60 dark:divide-zinc-800/60">
                {isLoading ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-zinc-500">
                      Loading users...
                    </td>
                  </tr>
                ) : filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-zinc-500">
                      No users found.
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((u) => {
                    const isSelf = u.id === currentUser.id;
                    return (
                      <tr
                        key={u.id}
                        className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/30"
                      >
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-2.5">
                            <span
                              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
                              style={{ backgroundColor: u.color || "#6366f1" }}
                            >
                              {u.initials}
                            </span>
                            <div>
                              <div className="font-medium text-zinc-900 dark:text-zinc-100">
                                {u.name} {isSelf && <span className="text-[10px] text-indigo-500">(You)</span>}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-2.5 font-mono text-[11px] text-zinc-600 dark:text-zinc-400">
                          {u.email}
                        </td>
                        <td className="px-4 py-2.5">
                          <select
                            aria-label={`Role for ${u.name}`}
                            disabled={isSelf || busyUserId === u.id}
                            value={u.default_role}
                            onChange={(e) =>
                              void handleRoleChange(u, e.target.value as BoardRole)
                            }
                            className="rounded-md border border-zinc-200 bg-zinc-50 px-2 py-1 font-mono text-[11px] font-medium disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-950"
                          >
                            <option value="ADMIN">ADMIN</option>
                            <option value="EDITOR">EDITOR</option>
                            <option value="VIEWER">VIEWER</option>
                          </select>
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <button
                            type="button"
                            disabled={isSelf || busyUserId === u.id}
                            aria-label={`Delete ${u.name}`}
                            title={
                              isSelf
                                ? "Cannot delete your own active account"
                                : `Delete ${u.name}`
                            }
                            onClick={() => void handleDeleteUser(u)}
                            className="inline-flex items-center gap-1 rounded-md border border-rose-500/20 bg-rose-500/10 px-2 py-1 text-[11px] font-medium text-rose-600 hover:bg-rose-500/20 disabled:opacity-40 disabled:cursor-not-allowed dark:text-rose-400"
                          >
                            <Trash2 className="h-3 w-3" />
                            <span>Delete</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}

export default function AdminUsersPage() {
  return (
    <AuthGuard>
      <AdminUsersContent />
    </AuthGuard>
  );
}
