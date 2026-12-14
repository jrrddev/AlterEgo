'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  LogOut,
  MessageSquare,
  RotateCcw,
  Search,
  Shield,
  SlidersHorizontal,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { AlterEgoLogo } from '@/components/AlterEgoLogo';
import {
  adminClearUserHistory,
  adminCreateUser,
  adminDeleteUser,
  adminResetUserQuota,
  adminUpdateUserQuota,
  adminUpdateUserSettings,
  logout,
} from '@/app/actions';

export interface AppUser {
  id: string;
  username: string;
  role: 'admin' | 'user';
  messages_sent: number;
  message_limit: number;
  created_at?: string;
}

interface AdminClientUIProps {
  initialUsers: AppUser[];
  currentAdminId: string;
  currentUsername: string;
}

const MAX_QUOTA_VALUE = 1_000_000;
const CREATE_PRESETS = [25, 50, 100, 250] as const;
const MODAL_QUOTA_PRESETS = [25, 50, 100, 250, 500] as const;

function clampQuota(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(MAX_QUOTA_VALUE, Math.trunc(value)));
}

function formatCreatedDate(dateString?: string): string | null {
  if (!dateString) return null;
  const parsed = new Date(dateString);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function AdminClientUI({
  initialUsers,
  currentAdminId,
  currentUsername,
}: AdminClientUIProps) {
  const [users, setUsers] = useState<AppUser[]>(initialUsers);
  const [searchQuery, setSearchQuery] = useState('');
  const [banner, setBanner] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Create user form state
  const [createUsername, setCreateUsername] = useState('');
  const [createPassword, setCreatePassword] = useState('');
  const [showCreatePassword, setShowCreatePassword] = useState(false);
  const [createRole, setCreateRole] = useState<'user' | 'admin'>('user');
  const [createLimit, setCreateLimit] = useState('50');
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Row-level controls state
  const [limitDrafts, setLimitDrafts] = useState<Record<string, string>>(() =>
    Object.fromEntries(initialUsers.map((u) => [u.id, String(u.message_limit)]))
  );
  const [busyUserIds, setBusyUserIds] = useState<Record<string, string>>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // User Settings Modal state
  const [editingUser, setEditingUser] = useState<AppUser | null>(null);
  const [modalUsername, setModalUsername] = useState('');
  const [modalRole, setModalRole] = useState<'admin' | 'user'>('user');
  const [modalMessagesSent, setModalMessagesSent] = useState('0');
  const [modalMessageLimit, setModalMessageLimit] = useState('50');
  const [modalNewPassword, setModalNewPassword] = useState('');
  const [showModalPassword, setShowModalPassword] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [modalNotice, setModalNotice] = useState<string | null>(null);
  const [isSavingModal, setIsSavingModal] = useState(false);
  const [confirmClearHistory, setConfirmClearHistory] = useState(false);
  const [isClearingHistory, setIsClearingHistory] = useState(false);

  const setUserBusy = (userId: string, action: string | null) => {
    setBusyUserIds((prev) => {
      if (!action) {
        const next = { ...prev };
        delete next[userId];
        return next;
      }
      return { ...prev, [userId]: action };
    });
  };

  const applyUpdatedUser = (updatedUser: AppUser) => {
    setUsers((prev) => prev.map((u) => (u.id === updatedUser.id ? updatedUser : u)));
    setLimitDrafts((prev) => ({
      ...prev,
      [updatedUser.id]: String(updatedUser.message_limit),
    }));
  };

  const openUserSettings = (user: AppUser) => {
    setEditingUser(user);
    setModalUsername(user.username);
    setModalRole(user.role);
    setModalMessagesSent(String(user.messages_sent));
    setModalMessageLimit(String(user.message_limit));
    setModalNewPassword('');
    setShowModalPassword(false);
    setModalError(null);
    setModalNotice(null);
    setConfirmClearHistory(false);
  };

  const closeUserSettings = () => {
    if (isSavingModal || isClearingHistory) return;
    setEditingUser(null);
    setModalError(null);
    setModalNotice(null);
    setConfirmClearHistory(false);
  };

  useEffect(() => {
    if (!editingUser) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSavingModal && !isClearingHistory) {
        setEditingUser(null);
        setModalError(null);
        setModalNotice(null);
        setConfirmClearHistory(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editingUser, isSavingModal, isClearingHistory]);

  const stats = useMemo(() => {
    const adminCount = users.filter((u) => u.role === 'admin').length;
    const totalMessages = users.reduce((sum, u) => sum + u.messages_sent, 0);
    const atLimitCount = users.filter(
      (u) => u.role !== 'admin' && u.messages_sent >= u.message_limit
    ).length;

    return {
      totalUsers: users.length,
      adminCount,
      standardCount: users.length - adminCount,
      totalMessages,
      atLimitCount,
    };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.username.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q)
    );
  }, [users, searchQuery]);

  const handleCreate = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setCreateError(null);
    setBanner(null);

    const parsedLimit = Number.parseInt(createLimit, 10);
    if (!Number.isInteger(parsedLimit) || parsedLimit < 0 || parsedLimit > MAX_QUOTA_VALUE) {
      setCreateError(`Max quota must be between 0 and ${MAX_QUOTA_VALUE.toLocaleString()}.`);
      return;
    }

    setIsCreating(true);
    const formData = new FormData();
    formData.set('username', createUsername);
    formData.set('password', createPassword);
    formData.set('role', createRole);
    formData.set('limit', String(parsedLimit));

    const result = await adminCreateUser(formData);
    setIsCreating(false);

    if (result.error || !result.user) {
      setCreateError(result.error || 'Failed to create user.');
      return;
    }

    const createdUser = result.user as AppUser;
    setUsers((prev) => [createdUser, ...prev]);
    setLimitDrafts((prev) => ({
      ...prev,
      [createdUser.id]: String(createdUser.message_limit),
    }));
    setCreateUsername('');
    setCreatePassword('');
    setCreateRole('user');
    setCreateLimit('50');
    setBanner({
      type: 'success',
      message: `Created ${createdUser.username} with a ${createdUser.message_limit.toLocaleString()}-message quota.`,
    });
  };

  const handleResetQuota = async (user: AppUser) => {
    setBanner(null);
    setUserBusy(user.id, 'reset');
    const result = await adminResetUserQuota(user.id);
    setUserBusy(user.id, null);

    if (result.error || !result.user) {
      setBanner({
        type: 'error',
        message: result.error || `Failed to reset quota for ${user.username}.`,
      });
      return;
    }

    applyUpdatedUser(result.user as AppUser);
    setBanner({
      type: 'success',
      message: `Reset message quota for ${user.username} back to 0.`,
    });
  };

  const handleAdjustDraftLimit = (user: AppUser, delta: number) => {
    const currentRaw = limitDrafts[user.id] ?? String(user.message_limit);
    const currentNum = Number.parseInt(currentRaw, 10);
    const base = Number.isNaN(currentNum) ? user.message_limit : currentNum;
    const nextVal = clampQuota(base + delta);
    setLimitDrafts((prev) => ({ ...prev, [user.id]: String(nextVal) }));
  };

  const handleSaveInlineQuota = async (user: AppUser) => {
    const raw = limitDrafts[user.id] ?? String(user.message_limit);
    const parsedLimit = Number.parseInt(raw, 10);

    if (!Number.isInteger(parsedLimit) || parsedLimit < 0 || parsedLimit > MAX_QUOTA_VALUE) {
      setBanner({
        type: 'error',
        message: `Max quota for ${user.username} must be between 0 and ${MAX_QUOTA_VALUE.toLocaleString()}.`,
      });
      return;
    }

    if (parsedLimit === user.message_limit) return;

    setBanner(null);
    setUserBusy(user.id, 'quota');
    const result = await adminUpdateUserQuota(user.id, parsedLimit);
    setUserBusy(user.id, null);

    if (result.error || !result.user) {
      setBanner({
        type: 'error',
        message: result.error || `Failed to update max quota for ${user.username}.`,
      });
      return;
    }

    applyUpdatedUser(result.user as AppUser);
    setBanner({
      type: 'success',
      message: `Updated ${user.username}'s max quota to ${parsedLimit.toLocaleString()} messages.`,
    });
  };

  const handleConfirmDelete = async (user: AppUser) => {
    setBanner(null);
    setUserBusy(user.id, 'delete');
    const result = await adminDeleteUser(user.id);
    setUserBusy(user.id, null);

    if (result.error) {
      setBanner({ type: 'error', message: result.error });
      return;
    }

    setUsers((prev) => prev.filter((u) => u.id !== user.id));
    setConfirmDeleteId(null);
    setBanner({
      type: 'success',
      message: `Deleted user ${user.username}.`,
    });
  };

  const handleSaveModalSettings = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editingUser) return;

    setModalError(null);
    setModalNotice(null);

    const parsedSent = Number.parseInt(modalMessagesSent, 10);
    const parsedLimit = Number.parseInt(modalMessageLimit, 10);

    if (
      !Number.isInteger(parsedSent) ||
      parsedSent < 0 ||
      parsedSent > MAX_QUOTA_VALUE ||
      !Number.isInteger(parsedLimit) ||
      parsedLimit < 0 ||
      parsedLimit > MAX_QUOTA_VALUE
    ) {
      setModalError(`Quota values must be whole numbers between 0 and ${MAX_QUOTA_VALUE.toLocaleString()}.`);
      return;
    }

    setIsSavingModal(true);
    const result = await adminUpdateUserSettings({
      userId: editingUser.id,
      username: modalUsername,
      role: modalRole,
      messageLimit: parsedLimit,
      messagesSent: parsedSent,
      newPassword: modalNewPassword,
    });
    setIsSavingModal(false);

    if (result.error || !result.user) {
      setModalError(result.error || 'Failed to save user settings.');
      return;
    }

    const updated = result.user as AppUser;
    applyUpdatedUser(updated);
    setEditingUser(null);
    setBanner({
      type: 'success',
      message: `Saved settings for ${updated.username}.`,
    });
  };

  const handleClearUserHistory = async () => {
    if (!editingUser) return;
    setModalError(null);
    setModalNotice(null);
    setIsClearingHistory(true);

    const result = await adminClearUserHistory(editingUser.id);
    setIsClearingHistory(false);
    setConfirmClearHistory(false);

    if (result.error) {
      setModalError(result.error);
      return;
    }

    setModalNotice(`Cleared all saved chat history for ${editingUser.username}.`);
  };

  const parsedModalSent = clampQuota(Number.parseInt(modalMessagesSent || '0', 10));
  const parsedModalLimit = clampQuota(Number.parseInt(modalMessageLimit || '0', 10));
  const modalRemaining = Math.max(0, parsedModalLimit - parsedModalSent);
  const modalUsagePct =
    parsedModalLimit > 0
      ? Math.min(100, Math.round((parsedModalSent / parsedModalLimit) * 100))
      : parsedModalSent > 0
        ? 100
        : 0;

  return (
    <div className="min-h-screen bg-background text-foreground relative overflow-x-hidden">
      {/* Subtle Dot Grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 bg-grid-pattern opacity-[0.26] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_80%)]"
      />

      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#09090b]/85 backdrop-blur-xl">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <AlterEgoLogo size={32} className="w-8 h-8 shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-bold tracking-tight text-white truncate">
                  Admin Dashboard
                </h1>
                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-primary-500/15 border border-primary-500/30 text-[11px] font-medium text-primary-400">
                  <Shield size={11} />
                  {currentUsername}
                </span>
              </div>
              <p className="text-xs text-zinc-400 hidden sm:block">
                Manage user quotas, access roles, and account settings
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/chat"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-zinc-200 transition-colors"
            >
              <ArrowLeft size={14} />
              <span>Back to Chat</span>
            </Link>
            <button
              type="button"
              onClick={() => logout()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium text-zinc-400 hover:text-red-400 hover:bg-white/[0.05] border border-transparent hover:border-white/10 transition-colors cursor-pointer"
            >
              <LogOut size={14} />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Summary Stats */}
        <section aria-label="Account summary" className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="pixel-panel rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs text-zinc-400">Total Users</p>
              <p className="text-2xl font-bold text-white mt-1 font-mono">
                {stats.totalUsers}
              </p>
              <p className="text-[11px] text-zinc-500 mt-0.5">
                {stats.standardCount} standard · {stats.adminCount} admin
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-primary-500/15 border border-primary-500/25 flex items-center justify-center text-primary-400 shrink-0">
              <Users size={18} />
            </div>
          </div>

          <div className="pixel-panel rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs text-zinc-400">Messages Sent</p>
              <p className="text-2xl font-bold text-white mt-1 font-mono">
                {stats.totalMessages.toLocaleString()}
              </p>
              <p className="text-[11px] text-zinc-500 mt-0.5">
                Across all active accounts
              </p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center text-emerald-400 shrink-0">
              <MessageSquare size={18} />
            </div>
          </div>

          <div className="pixel-panel rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs text-zinc-400">At Quota Limit</p>
              <p className="text-2xl font-bold text-white mt-1 font-mono">
                {stats.atLimitCount}
              </p>
              <p className="text-[11px] text-zinc-500 mt-0.5">
                {stats.atLimitCount === 0
                  ? 'All users have quota remaining'
                  : 'Users ready for a quota reset'}
              </p>
            </div>
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                stats.atLimitCount > 0
                  ? 'bg-red-500/15 border-red-500/25 text-red-400'
                  : 'bg-white/[0.05] border-white/10 text-zinc-400'
              }`}
            >
              <RotateCcw size={18} />
            </div>
          </div>
        </section>

        {/* Inline Feedback Banner */}
        {banner && (
          <div
            role="status"
            className={`rounded-xl px-4 py-3 text-sm flex items-center justify-between gap-3 border animate-fade-in ${
              banner.type === 'success'
                ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
                : 'bg-red-500/10 border-red-500/25 text-red-300'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {banner.type === 'success' ? (
                <CheckCircle2 size={16} className="shrink-0 text-emerald-400" />
              ) : (
                <AlertCircle size={16} className="shrink-0 text-red-400" />
              )}
              <span className="truncate">{banner.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setBanner(null)}
              aria-label="Dismiss notification"
              className="p-1 rounded-lg hover:bg-white/10 text-current/70 hover:text-current transition-colors cursor-pointer shrink-0"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {/* Main Workspace Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          {/* Left: Create User Panel */}
          <section className="pixel-panel rounded-2xl p-5 sm:p-6">
            <div className="flex items-center gap-2.5 mb-5">
              <div className="w-8 h-8 rounded-lg bg-primary-500/15 border border-primary-500/25 flex items-center justify-center text-primary-400">
                <UserPlus size={16} />
              </div>
              <div>
                <h2 className="text-base font-semibold text-white">Create User</h2>
                <p className="text-xs text-zinc-400">Provision a new account and quota</p>
              </div>
            </div>

            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label
                  htmlFor="create-username"
                  className="text-xs font-medium text-zinc-300 block mb-1.5"
                >
                  Username
                </label>
                <input
                  id="create-username"
                  value={createUsername}
                  onChange={(e) => setCreateUsername(e.target.value)}
                  required
                  maxLength={64}
                  placeholder="e.g. alex"
                  className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 transition-all"
                />
              </div>

              <div>
                <label
                  htmlFor="create-password"
                  className="text-xs font-medium text-zinc-300 block mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="create-password"
                    type={showCreatePassword ? 'text' : 'password'}
                    value={createPassword}
                    onChange={(e) => setCreatePassword(e.target.value)}
                    required
                    placeholder="Set an initial password"
                    className="w-full bg-white/[0.04] border border-white/10 rounded-xl pl-3.5 pr-10 py-2.5 text-sm text-white placeholder:text-zinc-500 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCreatePassword((prev) => !prev)}
                    aria-label={showCreatePassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    {showCreatePassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              <div>
                <span className="text-xs font-medium text-zinc-300 block mb-1.5">
                  Role
                </span>
                <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-white/[0.03] border border-white/[0.08]">
                  <button
                    type="button"
                    onClick={() => setCreateRole('user')}
                    className={`py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      createRole === 'user'
                        ? 'bg-white/10 text-white border border-white/10'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    Standard User
                  </button>
                  <button
                    type="button"
                    onClick={() => setCreateRole('admin')}
                    className={`py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      createRole === 'admin'
                        ? 'bg-primary-500/20 text-primary-400 border border-primary-500/30'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    Admin
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="create-limit"
                  className="text-xs font-medium text-zinc-300 block mb-1.5"
                >
                  Max Quota (messages)
                </label>
                <input
                  id="create-limit"
                  type="number"
                  min={0}
                  max={MAX_QUOTA_VALUE}
                  value={createLimit}
                  onChange={(e) => setCreateLimit(e.target.value)}
                  required
                  className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-3.5 py-2.5 text-sm font-mono text-white outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 transition-all"
                />
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {CREATE_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setCreateLimit(String(preset))}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-mono border transition-colors cursor-pointer ${
                        createLimit === String(preset)
                          ? 'bg-primary-500/20 border-primary-500/40 text-primary-400'
                          : 'bg-white/[0.03] border-white/[0.08] text-zinc-400 hover:text-white hover:bg-white/[0.07]'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              {createError && (
                <div
                  role="alert"
                  className="bg-red-500/10 border border-red-500/25 text-red-300 rounded-xl px-3 py-2 text-xs flex items-center gap-2"
                >
                  <AlertCircle size={14} className="shrink-0 text-red-400" />
                  <span>{createError}</span>
                </div>
              )}

              <button
                disabled={isCreating}
                type="submit"
                className="w-full py-2.5 rounded-xl text-sm font-semibold text-white bg-primary-600 hover:bg-primary-500 inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
              >
                {isCreating ? (
                  <>
                    <Loader2 size={15} className="animate-spin" />
                    Creating...
                  </>
                ) : (
                  <>
                    <UserPlus size={15} />
                    Create User
                  </>
                )}
              </button>
            </form>
          </section>

          {/* Right: Active Users & Quota Controls */}
          <section className="lg:col-span-2 pixel-panel rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <h2 className="text-base font-semibold text-white">Users & Quotas</h2>
                <span className="px-2 py-0.5 rounded-full text-xs font-mono bg-white/[0.06] border border-white/10 text-zinc-300">
                  {filteredUsers.length}
                </span>
              </div>

              <div className="relative w-full sm:w-64">
                <Search
                  size={14}
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter by username or role..."
                  aria-label="Filter users"
                  className="w-full bg-white/[0.04] border border-white/10 rounded-xl pl-8 pr-3 py-2 text-xs text-white placeholder:text-zinc-500 outline-none focus:border-primary-500 transition-colors"
                />
              </div>
            </div>

            {filteredUsers.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/10 py-12 px-4 text-center">
                <p className="text-sm text-zinc-400">
                  {users.length === 0
                    ? 'No users found yet.'
                    : 'No users match your search filter.'}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredUsers.map((user) => {
                  const busyAction = busyUserIds[user.id];
                  const isBusy = Boolean(busyAction);
                  const isSelf = user.id === currentAdminId;
                  const isAdminUser = user.role === 'admin';
                  const remaining = Math.max(0, user.message_limit - user.messages_sent);
                  const pct =
                    user.message_limit > 0
                      ? Math.min(100, Math.round((user.messages_sent / user.message_limit) * 100))
                      : user.messages_sent > 0
                        ? 100
                        : 0;
                  const isAtLimit = !isAdminUser && remaining === 0;
                  const isLowQuota = !isAdminUser && remaining > 0 && remaining <= 3;

                  const draftLimitStr = limitDrafts[user.id] ?? String(user.message_limit);
                  const parsedDraftLimit = Number.parseInt(draftLimitStr, 10);
                  const isDraftValid =
                    Number.isInteger(parsedDraftLimit) &&
                    parsedDraftLimit >= 0 &&
                    parsedDraftLimit <= MAX_QUOTA_VALUE;
                  const isLimitDirty = isDraftValid && parsedDraftLimit !== user.message_limit;
                  const createdLabel = formatCreatedDate(user.created_at);

                  return (
                    <div
                      key={user.id}
                      className="rounded-xl bg-white/[0.025] border border-white/[0.08] hover:border-white/15 p-4 transition-colors space-y-3"
                    >
                      {/* Top row: Identity + Row Actions */}
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-white truncate">
                              {user.username}
                            </span>
                            <span
                              className={`text-[11px] px-2 py-0.5 rounded-full font-medium border ${
                                isAdminUser
                                  ? 'bg-primary-500/15 border-primary-500/30 text-primary-400'
                                  : 'bg-white/[0.06] border-white/10 text-zinc-300'
                              }`}
                            >
                              {user.role}
                            </span>
                            {isSelf && (
                              <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/25 text-emerald-300 font-medium">
                                You
                              </span>
                            )}
                          </div>
                          {createdLabel && (
                            <p className="text-[11px] text-zinc-500">
                              Joined {createdLabel}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => openUserSettings(user)}
                            disabled={isBusy}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-medium text-zinc-200 transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <SlidersHorizontal size={13} />
                            <span>Settings</span>
                          </button>

                          {!isAdminUser && !isSelf && (
                            confirmDeleteId === user.id ? (
                              <div className="flex items-center gap-1 bg-[#111116] border border-red-500/30 rounded-lg p-1">
                                <span className="text-[11px] text-red-300 px-1.5">
                                  Delete?
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleConfirmDelete(user)}
                                  disabled={isBusy}
                                  className="px-2 py-0.5 rounded-md bg-red-500/25 hover:bg-red-500/35 text-red-200 text-[11px] font-medium transition-colors cursor-pointer disabled:opacity-50"
                                >
                                  {busyAction === 'delete' ? 'Deleting...' : 'Confirm'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  disabled={isBusy}
                                  aria-label="Cancel delete"
                                  className="p-1 rounded-md text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                                >
                                  <X size={12} />
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(user.id)}
                                disabled={isBusy}
                                aria-label={`Delete ${user.username}`}
                                title={`Delete ${user.username}`}
                                className="p-1.5 rounded-lg text-zinc-500 hover:text-red-400 hover:bg-red-500/10 border border-transparent hover:border-red-500/20 transition-colors cursor-pointer disabled:opacity-50"
                              >
                                <Trash2 size={15} />
                              </button>
                            )
                          )}
                        </div>
                      </div>

                      {/* Middle row: Quota Progress & Inline Controls */}
                      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center pt-2 border-t border-white/[0.06]">
                        {/* Usage Bar */}
                        <div className="md:col-span-5 space-y-1.5">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-mono text-zinc-200">
                              {isAdminUser
                                ? `${user.messages_sent.toLocaleString()} sent`
                                : `${user.messages_sent.toLocaleString()} / ${user.message_limit.toLocaleString()}`}
                            </span>
                            {isAdminUser ? (
                              <span className="text-[11px] px-1.5 py-0.5 rounded bg-primary-500/15 text-primary-400 font-medium">
                                Unlimited
                              </span>
                            ) : (
                              <span
                                className={`text-[11px] font-mono ${
                                  isAtLimit
                                    ? 'text-red-400 font-semibold'
                                    : isLowQuota
                                      ? 'text-amber-400'
                                      : 'text-emerald-400'
                                }`}
                              >
                                {isAtLimit
                                  ? 'Limit reached'
                                  : `${remaining.toLocaleString()} left`}
                              </span>
                            )}
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-white/[0.07] overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
                                isAdminUser
                                  ? 'bg-primary-500/70'
                                  : isAtLimit
                                    ? 'bg-red-400'
                                    : isLowQuota
                                      ? 'bg-amber-400'
                                      : 'bg-emerald-400'
                              }`}
                              style={{ width: isAdminUser ? '100%' : `${pct}%` }}
                            />
                          </div>
                        </div>

                        {/* Quick Quota Controls */}
                        <div className="md:col-span-7 flex flex-wrap items-center justify-start md:justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => handleResetQuota(user)}
                            disabled={isBusy || user.messages_sent === 0}
                            title={
                              user.messages_sent === 0
                                ? 'Quota usage is already 0'
                                : `Reset sent messages for ${user.username} to 0`
                            }
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 text-xs font-medium text-zinc-200 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            {busyAction === 'reset' ? (
                              <Loader2 size={13} className="animate-spin" />
                            ) : (
                              <RotateCcw size={13} />
                            )}
                            <span>Reset</span>
                          </button>

                          <div className="inline-flex items-center rounded-lg bg-black/30 border border-white/10 p-0.5">
                            <button
                              type="button"
                              onClick={() => handleAdjustDraftLimit(user, -10)}
                              disabled={isBusy}
                              aria-label={`Decrease max quota for ${user.username} by 10`}
                              className="px-2 py-1 rounded-md text-[11px] font-mono text-zinc-400 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer disabled:opacity-40"
                            >
                              -10
                            </button>
                            <input
                              type="number"
                              min={0}
                              max={MAX_QUOTA_VALUE}
                              aria-label={`Max quota for ${user.username}`}
                              value={draftLimitStr}
                              onChange={(e) =>
                                setLimitDrafts((prev) => ({
                                  ...prev,
                                  [user.id]: e.target.value,
                                }))
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  void handleSaveInlineQuota(user);
                                }
                              }}
                              className="w-16 bg-transparent text-center text-xs font-mono text-white outline-none px-1"
                            />
                            <button
                              type="button"
                              onClick={() => handleAdjustDraftLimit(user, 10)}
                              disabled={isBusy}
                              aria-label={`Increase max quota for ${user.username} by 10`}
                              className="px-2 py-1 rounded-md text-[11px] font-mono text-zinc-400 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer disabled:opacity-40"
                            >
                              +10
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleSaveInlineQuota(user)}
                            disabled={isBusy || !isLimitDirty}
                            title="Apply max quota"
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                              isLimitDirty
                                ? 'bg-primary-600 hover:bg-primary-500 text-white cursor-pointer'
                                : 'bg-white/[0.03] border border-white/[0.06] text-zinc-500 cursor-not-allowed'
                            }`}
                          >
                            {busyAction === 'quota' ? (
                              <Loader2 size={13} className="animate-spin" />
                            ) : (
                              <Check size={13} />
                            )}
                            <span>Save</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </main>

      {/* User Settings Modal */}
      {editingUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fade-in"
          onClick={closeUserSettings}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="user-settings-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg pixel-panel rounded-2xl border border-white/15 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
          >
            {/* Modal Header */}
            <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <h2
                  id="user-settings-title"
                  className="text-base font-semibold text-white truncate"
                >
                  User Settings · {editingUser.username}
                </h2>
                <p className="text-xs text-zinc-400">
                  Adjust quotas, credentials, role, or saved history
                </p>
              </div>
              <button
                type="button"
                onClick={closeUserSettings}
                disabled={isSavingModal || isClearingHistory}
                aria-label="Close settings"
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-40"
              >
                <X size={16} />
              </button>
            </div>

            {/* Modal Form */}
            <form
              onSubmit={handleSaveModalSettings}
              className="flex-1 overflow-y-auto p-5 space-y-5"
            >
              {/* Quota Controls */}
              <div className="rounded-xl bg-white/[0.03] border border-white/[0.08] p-4 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    Quota Controls
                  </span>
                  <span className="text-xs font-mono text-zinc-300">
                    {modalRole === 'admin'
                      ? `${parsedModalSent.toLocaleString()} sent · Unlimited`
                      : `${modalRemaining.toLocaleString()} left`}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="modal-messages-sent"
                      className="text-xs font-medium text-zinc-300 block mb-1.5"
                    >
                      Messages Used
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        id="modal-messages-sent"
                        type="number"
                        min={0}
                        max={MAX_QUOTA_VALUE}
                        value={modalMessagesSent}
                        onChange={(e) => setModalMessagesSent(e.target.value)}
                        required
                        className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-3 py-2 text-sm font-mono text-white outline-none focus:border-primary-500"
                      />
                      <button
                        type="button"
                        onClick={() => setModalMessagesSent('0')}
                        className="shrink-0 inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-zinc-200 transition-colors cursor-pointer"
                      >
                        <RotateCcw size={12} />
                        <span>Reset</span>
                      </button>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="modal-message-limit"
                      className="text-xs font-medium text-zinc-300 block mb-1.5"
                    >
                      Max Quota
                    </label>
                    <input
                      id="modal-message-limit"
                      type="number"
                      min={0}
                      max={MAX_QUOTA_VALUE}
                      value={modalMessageLimit}
                      onChange={(e) => setModalMessageLimit(e.target.value)}
                      required
                      className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-3 py-2 text-sm font-mono text-white outline-none focus:border-primary-500"
                    />
                  </div>
                </div>

                {/* Quick Limit Presets & Increments */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {MODAL_QUOTA_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setModalMessageLimit(String(preset))}
                      className={`px-2 py-1 rounded-lg text-[11px] font-mono border transition-colors cursor-pointer ${
                        modalMessageLimit === String(preset)
                          ? 'bg-primary-500/20 border-primary-500/40 text-primary-400'
                          : 'bg-white/[0.03] border-white/[0.08] text-zinc-400 hover:text-white hover:bg-white/[0.07]'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                  <span className="text-zinc-600 px-1">|</span>
                  {[10, 50].map((inc) => (
                    <button
                      key={inc}
                      type="button"
                      onClick={() =>
                        setModalMessageLimit(String(clampQuota(parsedModalLimit + inc)))
                      }
                      className="px-2 py-1 rounded-lg text-[11px] font-mono bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/25 text-emerald-300 transition-colors cursor-pointer"
                    >
                      +{inc}
                    </button>
                  ))}
                </div>

                {/* Live Quota Preview */}
                <div className="space-y-1">
                  <div className="h-1.5 w-full rounded-full bg-white/[0.07] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-200 ${
                        modalRole === 'admin'
                          ? 'bg-primary-500/70'
                          : modalRemaining === 0
                            ? 'bg-red-400'
                            : modalRemaining <= 3
                              ? 'bg-amber-400'
                              : 'bg-emerald-400'
                      }`}
                      style={{ width: modalRole === 'admin' ? '100%' : `${modalUsagePct}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-zinc-500 font-mono">
                    Preview: {parsedModalSent.toLocaleString()} / {parsedModalLimit.toLocaleString()} used
                  </p>
                </div>
              </div>

              {/* Account Settings */}
              <div className="space-y-3.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400 block">
                  Account Settings
                </span>

                <div>
                  <label
                    htmlFor="modal-username"
                    className="text-xs font-medium text-zinc-300 block mb-1.5"
                  >
                    Username
                  </label>
                  <input
                    id="modal-username"
                    value={modalUsername}
                    onChange={(e) => setModalUsername(e.target.value)}
                    required
                    maxLength={64}
                    className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white outline-none focus:border-primary-500"
                  />
                </div>

                <div>
                  <span className="text-xs font-medium text-zinc-300 block mb-1.5">
                    Role
                  </span>
                  <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-white/[0.03] border border-white/[0.08]">
                    <button
                      type="button"
                      disabled={editingUser.id === currentAdminId}
                      onClick={() => setModalRole('user')}
                      className={`py-2 rounded-lg text-xs font-medium transition-colors ${
                        modalRole === 'user'
                          ? 'bg-white/10 text-white border border-white/10'
                          : 'text-zinc-400 hover:text-zinc-200'
                      } disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer`}
                    >
                      Standard User
                    </button>
                    <button
                      type="button"
                      onClick={() => setModalRole('admin')}
                      className={`py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        modalRole === 'admin'
                          ? 'bg-primary-500/20 text-primary-400 border border-primary-500/30'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      Admin
                    </button>
                  </div>
                  {editingUser.id === currentAdminId && (
                    <p className="text-[11px] text-zinc-500 mt-1.5">
                      You cannot remove your own admin access.
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="modal-password"
                    className="text-xs font-medium text-zinc-300 block mb-1.5"
                  >
                    New Password
                  </label>
                  <div className="relative">
                    <input
                      id="modal-password"
                      type={showModalPassword ? 'text' : 'password'}
                      value={modalNewPassword}
                      onChange={(e) => setModalNewPassword(e.target.value)}
                      placeholder="Leave blank to keep current password"
                      className="w-full bg-white/[0.04] border border-white/10 rounded-xl pl-3.5 pr-10 py-2.5 text-sm text-white placeholder:text-zinc-500 outline-none focus:border-primary-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowModalPassword((prev) => !prev)}
                      aria-label={showModalPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                    >
                      {showModalPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>
              </div>

              {/* Chat History Management */}
              <div className="rounded-xl bg-white/[0.02] border border-white/[0.08] p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-zinc-200">
                    Saved Chat History
                  </p>
                  <p className="text-[11px] text-zinc-500">
                    Remove all saved persona messages for this user
                  </p>
                </div>

                {confirmClearHistory ? (
                  <div className="flex items-center gap-1.5 bg-[#111116] border border-red-500/30 rounded-lg p-1">
                    <button
                      type="button"
                      onClick={handleClearUserHistory}
                      disabled={isClearingHistory}
                      className="px-2.5 py-1 rounded-md bg-red-500/25 hover:bg-red-500/35 text-red-200 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {isClearingHistory ? 'Clearing...' : 'Confirm Clear'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearHistory(false)}
                      disabled={isClearingHistory}
                      className="px-2 py-1 rounded-md text-xs text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClearHistory(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.04] hover:bg-red-500/15 border border-white/10 hover:border-red-500/30 text-xs font-medium text-zinc-300 hover:text-red-300 transition-colors cursor-pointer"
                  >
                    <Trash2 size={13} />
                    <span>Clear Chat History</span>
                  </button>
                )}
              </div>

              {modalNotice && (
                <div
                  role="status"
                  className="bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 rounded-xl px-3.5 py-2.5 text-xs flex items-center gap-2"
                >
                  <CheckCircle2 size={14} className="shrink-0 text-emerald-400" />
                  <span>{modalNotice}</span>
                </div>
              )}

              {modalError && (
                <div
                  role="alert"
                  className="bg-red-500/10 border border-red-500/25 text-red-300 rounded-xl px-3.5 py-2.5 text-xs flex items-center gap-2"
                >
                  <AlertCircle size={14} className="shrink-0 text-red-400" />
                  <span>{modalError}</span>
                </div>
              )}

              {/* Modal Footer */}
              <div className="pt-2 border-t border-white/[0.08] flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={closeUserSettings}
                  disabled={isSavingModal || isClearingHistory}
                  className="px-4 py-2 rounded-xl text-xs sm:text-sm font-medium bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-zinc-300 transition-colors cursor-pointer disabled:opacity-40"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingModal || isClearingHistory}
                  className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-primary-600 hover:bg-primary-500 text-white inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isSavingModal ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Check size={14} />
                      Save Settings
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
